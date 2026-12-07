import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  registrationSchema,
  type RegistrationForm as FormInput,
  type RegistrationData,
} from '../../../shared/registration';
import type { MabitEvent } from './api';

export default function RegistrationForm({
  event,
  onSubmit,
  pending,
  error,
}: {
  event: MabitEvent | null;
  onSubmit: (data: RegistrationData) => void;
  pending: boolean;
  error: string;
}) {
  const [review, setReview] = useState<RegistrationData | null>(null);
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, RegistrationData>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      fullName: '',
      nickname: '',
      phone: '',
      origin: '',
      isStudying: false,
      isWorking: false,
      studyMajor: '',
      institution: '',
      occupation: '',
      photoConsent: false,
    },
  });
  const studying = watch('isStudying'),
    working = watch('isWorking');
  const field = (
    name:
      | 'fullName'
      | 'nickname'
      | 'phone'
      | 'origin'
      | 'studyMajor'
      | 'institution'
      | 'occupation',
    label: string,
    placeholder: string,
    autoComplete?: string,
  ) => (
    <label className="field" key={name}>
      <span>
        {label} <b aria-hidden="true">*</b>
      </span>
      <input
        {...register(name)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        maxLength={
          name === 'nickname'
            ? 40
            : name === 'phone'
              ? 30
              : name === 'institution' || name === 'occupation'
                ? 160
                : 120
        }
        type={name === 'phone' ? 'tel' : 'text'}
        aria-required="true"
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
      />
      {errors[name] && (
        <small className="error" id={`${name}-error`}>
          {errors[name]?.message}
        </small>
      )}
    </label>
  );
  if (review)
    return (
      <div className="form-content">
        <div className="section-label">LANGKAH 02 / 02</div>
        <h2>Datanya sudah benar?</h2>
        {event && <h3>{event.title}</h3>}
        <p className="muted">
          Cek dulu, ya. Kalau sudah benar, tinggal daftar!
        </p>
        <dl className="review-list">
          {[
            ['Nama lengkap', review.fullName],
            ['Nama panggilan', review.nickname],
            ['Nomor HP', review.phone],
            ['Asal', review.origin],
            ...(review.isStudying
              ? [
                  ['Jurusan', review.studyMajor],
                  ['Kampus', review.institution],
                ]
              : []),
            ...(review.isWorking ? [['Pekerjaan', review.occupation]] : []),
            [
              'Izin membagikan foto',
              review.photoConsent ? 'Boleh' : 'Tidak boleh',
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="notice">
          Nomor HP cuma buat panitia menghubungimu. Tidak perlu kode dari SMS.
          Setelah daftar, simpan kode peserta untuk check-in atau buka tiket di
          HP lain.
        </p>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <button
          className="primary wide"
          disabled={pending || !event?.registration_open}
          onClick={() => onSubmit(review)}
        >
          {pending ? (
            <LoaderCircle className="spin" size={18} />
          ) : (
            <Check size={18} />
          )}{' '}
          {pending ? 'Menyimpan pendaftaran…' : 'Ya, daftar sekarang'}
        </button>
        <button
          className="text-button"
          disabled={pending}
          onClick={() => setReview(null)}
        >
          <ChevronLeft size={16} /> Ubah data
        </button>
      </div>
    );
  return (
    <form
      className="form-content"
      onSubmit={handleSubmit((data) => setReview(data))}
      noValidate
    >
      <div className="form-heading">
        <div>
          <div className="section-label">LANGKAH 01 / 02</div>
          <h2>Kenalan dulu, yuk.</h2>
        </div>
        <span className="step-circle">01</span>
      </div>
      <p className="muted intro">
        Isi sedikit tentang kamu biar panitia bisa kenal lebih dekat.
      </p>
      <div className="fields-grid">
        {field('fullName', 'Nama lengkap', 'Nama lengkapmu', 'name')}
        {field(
          'nickname',
          'Nama panggilan',
          'Mau dipanggil siapa?',
          'nickname',
        )}
        {field('phone', 'Nomor HP', 'Contoh: 081234567890', 'tel')}
        {field(
          'origin',
          'Asal kota / daerah',
          'Contoh: Bekasi',
          'address-level2',
        )}
      </div>
      <p className="field-hint">
        Nomor HP cuma bisa dilihat panitia, bukan peserta lain.
      </p>
      <div className="status-block">
        <h3>Sekarang lagi sibuk apa?</h3>
        <p className="muted">
          Pilih yang cocok. Boleh pilih dua-duanya atau lewati kalau belum
          kuliah dan belum bekerja.
        </p>
        <label className={`choice ${studying ? 'selected' : ''}`}>
          <input type="checkbox" {...register('isStudying')} />
          <span>
            <strong>Lagi kuliah</strong>
            <small>Kuliah di mana dan ambil jurusan apa?</small>
          </span>
        </label>
        {studying && (
          <div className="conditional fields-grid">
            {field('studyMajor', 'Jurusan', 'Contoh: Teknik Informatika')}
            {field('institution', 'Nama kampus', 'Nama kampusmu')}
          </div>
        )}
        <label className={`choice ${working ? 'selected' : ''}`}>
          <input type="checkbox" {...register('isWorking')} />
          <span>
            <strong>Lagi bekerja</strong>
            <small>Punya usaha atau kerja freelance juga boleh</small>
          </span>
        </label>
        {working && (
          <div className="conditional">
            {field(
              'occupation',
              'Pekerjaan',
              'Contoh: Desainer grafis / wirausaha',
            )}
          </div>
        )}
      </div>
      <div className="privacy">
        <ShieldCheck size={19} />
        <p>
          Panitia pakai datamu untuk daftar peserta, menghubungimu, dan membagi
          kelompok. Kalau ikut kuis, nama panggilan dan skor 10 teratas tampil
          di proyektor. Tantangan Kenalan menampilkan nama panggilan dan jumlah
          teman. Foto profilmu terlihat oleh teman yang mencatat perkenalan
          denganmu; foto kegiatan pribadi dan catatan kenalan masuk ke buku
          kenanganmu. Penghapusan biodata dan foto dijadwalkan 90 hari setelah
          acara. Tiket bisa dibuka sampai 30 hari setelah acara. Mau ubah atau
          hapus data? Hubungi panitia, ya.
        </p>
      </div>
      <label className="consent">
        <input type="checkbox" {...register('privacyAccepted')} />
        <span>
          Saya sudah baca penjelasan penggunaan data dan data yang saya isi
          sudah benar. <b>*</b>
        </span>
      </label>
      {errors.privacyAccepted && (
        <small role="alert" className="error">
          {errors.privacyAccepted.message}
        </small>
      )}
      <label className="consent optional">
        <input type="checkbox" {...register('photoConsent')} />
        <span>
          Saya setuju foto kegiatan yang menampilkan saya dibagikan oleh
          panitia. <em>Boleh dilewati</em>
        </span>
      </label>
      <button type="submit" className="primary wide">
        Cek data saya <ArrowRight size={18} />
      </button>
      <p className="form-footnote">Daftar lewat aplikasi ini gratis.</p>
    </form>
  );
}
