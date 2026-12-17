import { useEffect, useRef, useState } from 'react';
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
  branchOptions,
  registrationFormSchema,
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
  const [other, setOther] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const stepChanged = useRef(false);
  useEffect(() => {
    if (stepChanged.current) heading.current?.focus();
  }, [review]);
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, RegistrationData>({
    resolver: zodResolver(registrationFormSchema),
    defaultValues: {
      fullName: '',
      nickname: '',
      phone: '',
      origin: '',
      branchName: '',
      isStudying: false,
      isWorking: false,
      studyMajor: '',
      institution: '',
      occupation: '',
      photoConsent: false,
    },
  });
  const studying = watch('isStudying'),
    working = watch('isWorking'),
    branch = watch('branch');
  const field = (
    name:
      | 'fullName'
      | 'nickname'
      | 'phone'
      | 'origin'
      | 'branchName'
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
        <h2 ref={heading} tabIndex={-1}>
          Cek data pendaftaran
        </h2>
        {event && (
          <p className="muted">
            <strong>{event.title}</strong>
            {event.starts_at &&
              ` · ${new Date(event.starts_at).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })}`}
          </p>
        )}
        <dl className="review-list">
          {[
            ['Nama lengkap', review.fullName],
            ['Nama panggilan', review.nickname],
            ['Nomor HP', review.phone],
            ['Asal', review.origin],
            [
              'Asal Cabang',
              review.branch === 'Lainnya' ? review.branchName : review.branch,
            ],
            ...(review.isStudying
              ? [
                  ['Jurusan', review.studyMajor],
                  ['Kampus', review.institution],
                ]
              : []),
            ...(review.isWorking ? [['Pekerjaan', review.occupation]] : []),
            ...(other ? [['Kegiatan sehari-hari', 'Lainnya']] : []),
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="notice">
          Setelah daftar, simpan kode peserta untuk check-in saat datang.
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
          <ChevronLeft size={16} /> Perbaiki data
        </button>
      </div>
    );
  return (
    <form
      className="form-content"
      onSubmit={handleSubmit((data) => {
        stepChanged.current = true;
        setReview(data);
      })}
      noValidate
    >
      <div className="form-heading">
        <div>
          <div className="section-label">LANGKAH 01 / 02</div>
          <h2 ref={heading} tabIndex={-1}>
            Daftar mabit
          </h2>
        </div>
      </div>
      <p className="muted intro">Isi data singkat untuk dapat tiket gratis.</p>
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
        <label className="field">
          <span>
            Asal Cabang <b aria-hidden="true">*</b>
          </span>
          <select
            {...register('branch')}
            defaultValue=""
            aria-required="true"
            aria-invalid={!!errors.branch}
            aria-describedby={errors.branch ? 'branch-error' : undefined}
          >
            <option value="" disabled>
              Pilih cabang
            </option>
            {branchOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
          {errors.branch && (
            <small className="error" id="branch-error">
              {errors.branch.message}
            </small>
          )}
        </label>
        {branch === 'Lainnya' &&
          field('branchName', 'Nama Cabang', 'Tulis nama cabangmu')}
      </div>
      <div className="status-block">
        <h3>Apa kegiatanmu sehari-hari?</h3>
        <p className="muted">
          Boleh pilih kuliah dan bekerja sekaligus. Pilih Lainnya jika keduanya
          kurang cocok.
        </p>
        <label className={`choice ${studying ? 'selected' : ''}`}>
          <input
            type="checkbox"
            {...register('isStudying', { onChange: () => setOther(false) })}
          />
          <span>
            <strong>Lagi kuliah</strong>
          </span>
        </label>
        {studying && (
          <div className="conditional fields-grid">
            {field('studyMajor', 'Jurusan', 'Contoh: Teknik Informatika')}
            {field('institution', 'Nama kampus', 'Nama kampusmu')}
          </div>
        )}
        <label className={`choice ${working ? 'selected' : ''}`}>
          <input
            type="checkbox"
            {...register('isWorking', { onChange: () => setOther(false) })}
          />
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
        <label className={`choice ${other ? 'selected' : ''}`}>
          <input
            type="checkbox"
            checked={other}
            onChange={(event) => {
              const checked = event.target.checked;
              setOther(checked);
              if (checked) {
                setValue('isStudying', false, { shouldValidate: true });
                setValue('isWorking', false, { shouldValidate: true });
              }
            }}
          />
          <span>
            <strong>Lainnya</strong>
          </span>
        </label>
      </div>
      <div className="privacy">
        <ShieldCheck size={19} />
        <p>
          Panitia pakai datamu untuk daftar peserta, menghubungimu, dan membagi
          kelompok. Kalau ikut kuis, nama panggilan dan skor 10 teratas tampil
          di proyektor. Tantangan Kenalan menampilkan nama panggilan dan jumlah
          teman. Foto profilmu terlihat oleh teman yang mencatat perkenalan
          denganmu; foto kegiatan pribadi dan catatan kenalan masuk ke buku
          kenanganmu.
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
      <button type="submit" className="primary wide">
        Cek data saya <ArrowRight size={18} />
      </button>
    </form>
  );
}
