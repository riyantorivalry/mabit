// Uses installed Chrome via CDP; no browser download or test data in the manual event.
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import { localRuntime, accounts, checked, signIn } from './local-runtime.mjs';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await fn()) return;
    await pause(250);
  }
  throw new Error('Timeout: ' + label);
}
class Page {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error
          ? p?.reject(new Error(msg.error.message))
          : p?.resolve(msg.result);
      } else if (msg.method === 'Page.javascriptDialogOpening')
        void this.call('Page.handleJavaScriptDialog', { accept: true });
    });
  }
  call(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.call('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw new Error('Browser evaluation failed: ' + r.exceptionDetails.text);
    return r.result.value;
  }
  async wait(expression, label) {
    await this.call('Page.bringToFront');
    await until(() => this.eval(expression), label);
  }
  async click(text, scope = 'button') {
    await this.call('Page.bringToFront');
    const expression = `(()=>{const el=[...document.querySelectorAll(${JSON.stringify(scope)})].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!el||el.disabled)return false;el.click();return true;})()`;
    await until(() => this.eval(expression), 'Klik ' + text);
  }
  async input(label, value) {
    await this.call('Page.bringToFront');
    const field = `[...document.querySelectorAll('label')].find(e=>e.textContent.trim().startsWith(${JSON.stringify(label)}))?.querySelector('input:not([type=checkbox]),textarea')`;
    await until(async () => {
      const focused = await this.eval(
        `(()=>{const input=${field};if(!input)return false;input.focus();input.select();return document.activeElement===input;})()`,
      );
      if (!focused) return false;
      await this.call('Input.insertText', { text: value });
      return this.eval(`(${field})?.value === ${JSON.stringify(value)}`);
    }, 'Input ' + label);
  }
  async check(label) {
    await until(
      () =>
        this.eval(
          `(()=>{const l=[...document.querySelectorAll('label')].find(e=>e.textContent.includes(${JSON.stringify(label)}));const input=l?.querySelector('input[type=checkbox]');if(!input)return false;if(!input.checked)input.click();return true;})()`,
        ),
      'Checkbox ' + label,
    );
  }
  async select(label, value) {
    await until(
      () =>
        this.eval(
          `(()=>{const l=[...document.querySelectorAll('label')].find(e=>e.textContent.trim().startsWith(${JSON.stringify(label)}));const el=l?.querySelector('select');if(!el)return false;el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`,
        ),
      'Select ' + label,
    );
  }
  async go(url) {
    await this.call('Page.navigate', { url });
    await this.wait("document.readyState==='complete'", 'Navigasi');
  }
  async screenshot(path) {
    const { data } = await this.call('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
    });
    writeFileSync(path, Buffer.from(data, 'base64'));
  }
}
async function main() {
  const runtime = localRuntime(),
    credentials = accounts(),
    base = JSON.parse(readFileSync('.local/running.json', 'utf8')).url;
  const chromePath = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync);
  if (!chromePath) throw new Error('Chrome atau Edge belum tersedia.');
  const stamp = Date.now(),
    profile = resolve(`.local/browser-${stamp}`),
    downloads = resolve(`.local/downloads-${stamp}`);
  mkdirSync(profile, { recursive: true });
  mkdirSync(downloads, { recursive: true });
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-background-networking',
      '--disable-gpu',
      '--remote-debugging-port=0',
      '--remote-debugging-address=127.0.0.1',
      `--user-data-dir=${profile}`,
      `--disk-cache-dir=${profile}/cache`,
    ],
    { windowsHide: true, stdio: 'ignore' },
  );
  const pages = [];
  try {
    await until(
      () => existsSync(profile + '/DevToolsActivePort'),
      'Chrome siap',
    );
    const port = readFileSync(profile + '/DevToolsActivePort', 'utf8').split(
      '\n',
    )[0];
    async function newPage({
      width = 1440,
      height = 1100,
      mobile = false,
    } = {}) {
      const target = await (
        await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
          method: 'PUT',
        })
      ).json();
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve, { once: true });
        ws.addEventListener('error', reject, { once: true });
      });
      const page = new Page(ws);
      pages.push(page);
      await page.call('Page.enable');
      await page.call('Runtime.enable');
      await page.call('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
      await page.call('Browser.setDownloadBehavior', {
        behavior: 'allow',
        downloadPath: downloads,
      });
      return page;
    }
    const staff = await signIn(runtime.client(), credentials.admin),
      slug = `browser-${stamp}`;
    const event = checked(
      await runtime.admin
        .from('events')
        .insert({
          slug,
          title: 'Mabit Simulasi Browser',
          description: 'Data sintetis uji browser.',
          location: 'Simulasi lokal',
          capacity: 10,
          registration_open: true,
          status: 'live',
          starts_at: new Date().toISOString(),
          ends_at: new Date(Date.now() + 86400000).toISOString(),
        })
        .select('id')
        .single(),
      'Acara browser',
    );
    for (const [role, a] of Object.entries(credentials))
      checked(
        await runtime.admin.from('event_staff').insert({
          event_id: event.id,
          auth_user_id: a.userId,
          role,
          active: true,
        }),
        'Akses browser',
      );
    const participant = await newPage({
      width: 390,
      height: 768,
      mobile: true,
    });
    await participant.go(`${base}/e/${slug}`);
    await participant.click('Daftar mabit');
    await participant.input('Nama lengkap', 'Peserta Browser Sahabat');
    await participant.input('Nama panggilan', 'Sahabat Browser');
    await participant.input('Nomor HP', `0812${randomInt(10000000, 99999999)}`);
    await participant.input('Asal kota', 'Simulasi lokal');
    await participant.check('Lagi kuliah');
    await participant.input('Jurusan', 'Informatika');
    await participant.input('Nama kampus', 'Kampus Simulasi');
    await participant.check('Lagi bekerja');
    await participant.input('Pekerjaan', 'Pekerja Simulasi');
    await participant.check('Saya sudah baca');
    await participant.click('Cek data saya');
    await participant.wait(
      "document.body.textContent.includes('Cek data pendaftaran')",
      'Ringkasan registrasi',
    );
    await participant.click('Ya, daftar sekarang');
    await participant.wait(
      "document.body.textContent.includes('Sampai bertemu di')",
      'Tiket peserta',
    );
    await participant.click('Simpan tiket & kode peserta');
    await until(
      () => readdirSync(downloads).some((n) => n.endsWith('.txt')),
      'Unduhan tiket',
    );
    const receipt = readFileSync(
      resolve(
        downloads,
        readdirSync(downloads).find((n) => n.endsWith('.txt')),
      ),
      'utf8',
    );
    const ticket = receipt.match(/^Tiket: ([a-f0-9]{64})$/m)?.[1];
    assert(ticket);
    const person = checked(
      await runtime.admin
        .from('participants')
        .select('id')
        .eq('event_id', event.id)
        .single(),
      'Peserta browser',
    );
    const participantCode = receipt.match(
      /^Kode peserta: ([A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4})$/m,
    )?.[1];
    assert(participantCode);
    const staffPage = await newPage();
    await staffPage.go(`${base}/e/${slug}/staff`);
    await staffPage.input('Email panitia', credentials.admin.email);
    await staffPage.input('Kata sandi', credentials.admin.password);
    await staffPage.click('Masuk');
    await staffPage.wait(
      "document.body.textContent.includes('Peserta Browser Sahabat')",
      'Roster peserta',
    );
    await staffPage.click('Check-in');
    await staffPage.input(
      'Atau ketik kode peserta',
      participantCode.toLowerCase(),
    );
    await staffPage.click('Cek tiket');
    await staffPage.click('Tandai sudah hadir');
    await staffPage.wait(
      "document.body.textContent.includes('SUDAH TERCATAT HADIR')",
      'Konfirmasi check-in',
    );
    const roster = () =>
      staff
        .rpc('get_staff_dashboard', { p_event: event.id })
        .then((r) => checked(r, 'Roster'));
    async function group(action, payload) {
      const r = await roster();
      checked(
        await staff.rpc('manage_teams', {
          p_event: event.id,
          p_action: action,
          p_version: r.rosterVersion,
          p_payload: { reason: 'Simulasi browser', ...payload },
        }),
        'Kelompok browser',
      );
    }
    await group('create', {
      companionName: 'Salman Al-Farisi',
      label: '',
      capacity: 8,
    });
    const r = await roster(),
      teamId = r.teams[0].id;
    await group('assign', { participantId: person.id, teamId });
    const game = () =>
      staff
        .rpc('get_game_snapshot', { p_event: event.id, p_staff: true })
        .then((r) => checked(r, 'Game browser'));
    async function cmd(action, payload = {}) {
      const s = await game(),
        a = s.assignments.find((a) => a.id === payload.assignmentId);
      checked(
        await staff.rpc('game_command', {
          p_event: event.id,
          p_action: action,
          p_request: randomUUID(),
          p_version: a ? a.version : s.gameVersion,
          p_payload: payload,
        }),
        'Game ' + action,
      );
    }
    await cmd('prepare');
    await cmd('operator', {
      teamId,
      participantId: person.id,
      note: 'Pengirim jawaban uji browser',
    });
    await cmd('care_task', {
      description: 'Menata perlengkapan simulasi browser',
    });
    await cmd('launch');
    await staffPage.click('Kegiatan');
    await staffPage.click('Misi & Lentera');
    await participant.go(`${base}/e/${slug}/game`);
    await participant.wait(
      "!!document.querySelector('.game-title')",
      'Halaman game peserta',
    );
    let expectedTotal = 0;
    for (let code = 1; code <= 5; code++) {
      let s = await game(),
        mission = s.missions.find((m) => m.code === code),
        a = s.assignments.find((a) => a.missionId === mission.id);
      await cmd('open_session', {
        missionId: mission.id,
        minutes: 15,
        location: 'Pos Browser',
        note: 'Sesi uji browser',
      });
      await participant.click('Muat ulang', '.game-title button');
      await participant.click('Mulai misi');
      await participant.wait(
        "!!document.querySelector('.mission-form')",
        'Form jawaban',
      );
      if (code === 1) {
        for (let i = 1; i <= 3; i++)
          await participant.input(
            'Kesamaan ' + i,
            ['Suka membaca', 'Ingin belajar bersama', 'Suka berbagi cerita'][
              i - 1
            ],
          );
        await participant.check('Sahabat Browser');
      } else {
        if (code === 5) {
          const state = await game(),
            task = state.tasks.find((t) => !t.assignmentId);
          await participant.select('Pilih tugas yang tersedia', task.id);
          await participant.click('Ambil tugas ini');
          await participant.wait(
            "document.body.textContent.includes('Tugas kelompok:')",
            'Klaim tugas',
          );
        }
        const label =
          code === 2
            ? 'Tulis urutan jawaban'
            : code === 3
              ? 'Tulis 7 poin penting'
              : 'Laporkan alas dan zigzag';
        await participant.input(
          code === 5 ? 'Ceritakan tugas yang sudah kalian kerjakan' : label,
          code === 3
            ? Array.from(
                { length: 7 },
                (_, i) => i + 1 + '. Catatan simulasi ' + (i + 1),
              ).join('\n')
            : 'Aktivitas simulasi didiskusikan bersama, dikerjakan, dan diperiksa petugas.',
        );
      }
      await participant.click('Kirim jawaban');
      await until(
        async () =>
          (await game()).assignments.find((v) => v.id === a.id).state ===
          'submitted',
        'Jawaban masuk',
      );
      assert.equal(
        (await game()).total ?? 0,
        expectedTotal,
        'Kiriman tidak menambah Lentera',
      );
      if (code === 1) {
        await staffPage.click('Akhiri Sesi 1 untuk semua kelompok');
        await staffPage.click(
          'Akhiri sesi untuk semua kelompok',
          'dialog button',
        );
        await until(
          async () =>
            !!(await game()).sessions.find(
              (session) => session.missionId === mission.id,
            )?.endedAt,
          'Sesi 1 ditutup',
        );
        assert.equal(
          (await game()).total ?? 0,
          expectedTotal,
          'Penutupan tidak menambah Lentera',
        );
        await staffPage.click('Penilaian1', '.staff-menu-items button');
      } else {
        await staffPage.click(
          'Muat ulang',
          '.staff-game .section-toolbar button',
        );
      }
      await staffPage.wait(
        `!![...document.querySelectorAll('.mission-review-queue li')].find(row => row.textContent.includes('Sesi ${code}'))`,
        'Kiriman tampil di antrean',
      );
      await staffPage.click('Nilai jawaban', '.mission-review-queue button');
      for (const rubric of mission.rubric)
        await staffPage.input(
          {
            'Tindakan relevan': 'Pilihan tindakan',
            'Diskusi inklusif': 'Semua anggota ikut diskusi',
            'Uji fungsi': 'Hasil uji jembatan',
            'Pembagian peran': 'Pembagian tugas',
            'Penjelasan strategi': 'Cara kelompok mengerjakan',
          }[rubric.label] || rubric.label,
          String(rubric.max),
        );
      await staffPage.check('Saya sudah cek');
      await staffPage.click(
        `Selesaikan misi & tambah ${mission.maxPoints} Lentera`,
      );
      await until(
        async () =>
          (await game()).assignments.find((v) => v.id === a.id).state ===
          'completed',
        'Validasi tersimpan',
      );
      expectedTotal += mission.maxPoints;
      const scored = await game();
      assert.equal(scored.total, expectedTotal);
      assert.equal(
        scored.ledger.length,
        code,
        'Satu transaksi Lentera per penilaian',
      );
      await staffPage.wait(
        "!![...document.querySelectorAll('h3')].find(heading => heading.textContent === '0 kiriman menunggu')",
        'Antrean kembali kosong',
      );
      await participant.click('Muat ulang', '.game-title button');
      await participant.wait(
        `document.querySelector('.energy-card progress')?.getAttribute('value') === '${expectedTotal}'`,
        'Lentera terlihat di HP peserta',
      );
      console.log(
        `PASS browser Sesi ${code}: +${mission.maxPoints} Lentera, total ${expectedTotal}`,
      );
      if (code !== 1) {
        await cmd('finish_session', {
          missionId: mission.id,
          note: 'Akhiri sesi browser untuk seluruh acara',
        });
      }
    }
    assert.equal((await game()).total, 190);
    console.log(
      'PASS browser: registrasi kuliah+kerja, unduh tiket, check-in, lima jawaban dan validasi panitia.',
    );
    await staffPage.click('Penutup');
    await staffPage.click('Sesi Penutup');
    await staffPage.click('Muat ulang sesi penutup');
    await staffPage.click('Mulai Susun Pesan Bersama');
    await participant.wait(
      "document.body.textContent.includes('Ambil potongan kelompok')",
      'Fragmen peserta',
    );
    await participant.click('Ambil potongan kelompok');
    const finale = () =>
      staff
        .rpc('get_finale_snapshot', { p_event: event.id, p_staff: true })
        .then((r) => checked(r, 'Finale browser'));
    await until(
      async () => (await finale()).fragments.every((f) => f.issued),
      'Fragmen terbit',
    );
    await staffPage.click('Muat ulang sesi penutup');
    await staffPage.click('Selesaikan susunan');
    await until(async () => (await finale()).phase === 'ready', 'Penutup siap');
    await staffPage.click('Muat ulang sesi penutup');
    await staffPage.click('Buka Pesan & Kartu Kenangan untuk peserta');
    await staffPage.click('Buka dan tampilkan di proyektor', 'dialog button');
    await until(
      async () => (await finale()).phase === 'unlocked',
      'Kapsul dibuka',
    );
    await participant.go(`${base}/e/${slug}/capsule`);
    await participant.wait(
      "!!document.querySelector('.capsule-card-image')",
      'Kartu peserta',
    );
    await participant.click('Unduh kartu kenangan');
    await until(
      () => readdirSync(downloads).some((n) => n.endsWith('.png')),
      'Unduhan kartu PNG',
    );
    const png = readFileSync(
      resolve(
        downloads,
        readdirSync(downloads).find((n) => n.endsWith('.png')),
      ),
    );
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert(png.length > 10000);
    await participant.screenshot('.local/capsule-browser.png');
    const projection = await newPage();
    await projection.go(`${base}/e/${slug}/display`);
    await projection.input('Email akun proyektor', credentials.display.email);
    await projection.input('Kata sandi', credentials.display.password);
    await projection.click('Masuk');
    await projection.wait(
      "document.body.textContent.includes('Pesan & Kartu Kenangan sudah dibuka!')",
      'Proyektor final',
    );
    assert(
      !(await projection.eval('document.body.textContent')).includes(
        'Sahabat Browser',
      ),
    );
    await projection.screenshot('.local/projector-browser.png');
    writeFileSync(
      '.local/browser-latest.json',
      JSON.stringify(
        {
          slug,
          eventId: event.id,
          checks: 'passed',
          total: 190,
          pngBytes: png.length,
          downloads,
          completedAt: new Date().toISOString(),
        },
        null,
        2,
      ) + '\n',
    );
    console.log(
      'PASS browser: puzzle, Pesan & Kartu Kenangan, PNG nyata, dan proyektor tanpa nama individu.',
    );
  } catch (error) {
    for (let i = 0; i < pages.length; i++) {
      try {
        await pages[i].screenshot(`.local/browser-failure-${i}.png`);
        const body = await pages[i].eval('document.body.innerText');
        writeFileSync(
          `.local/browser-failure-${i}.txt`,
          String(body)
            .replace(/[a-f0-9]{64}/g, '[TOKEN]')
            .replace(/\+?\d{10,15}/g, '[PHONE]'),
        );
      } catch {}
    }
    throw error;
  } finally {
    for (const page of pages) page.ws.close();
    chrome.kill();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
