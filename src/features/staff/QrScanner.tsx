import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { parseTicket } from '../../../shared/ticket';

export default function QrScanner({
  onScan,
}: {
  onScan: (ticket: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false),
    [error, setError] = useState('');
  const scanRef = useRef(onScan);
  scanRef.current = onScan;
  useEffect(() => {
    if (!active) return;
    let disposed = false,
      seen = false;
    let stop: (() => void) | undefined;
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error(
            'Kamera belum bisa dipakai di alamat ini. Coba buka lewat HTTPS atau localhost, atau ketik kode peserta di bawah.',
          );
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (disposed) return;
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          video.current!,
          (result, _error, controls) => {
            if (!result || disposed || seen) return;
            const token = parseTicket(result.getText());
            if (!token) {
              setError(
                'QR-nya belum cocok. Coba arahkan kamera ke QR tiket Jejak Sahabat.',
              );
              return;
            }
            seen = true;
            controls.stop();
            setActive(false);
            setError('');
            scanRef.current(token);
          },
        );
        stop = () => controls.stop();
        if (disposed) stop();
      } catch (e) {
        if (!disposed) {
          setError(
            e instanceof Error && e.message.includes('HTTPS')
              ? e.message
              : 'Kamera belum bisa dibuka. Izinkan akses kamera di browser, atau ketik kode peserta.',
          );
          setActive(false);
        }
      }
    })();
    return () => {
      disposed = true;
      stop?.();
      const stream = video.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [active]);
  return (
    <div className="scanner">
      <video
        ref={video}
        muted
        playsInline
        aria-label="Tampilan kamera untuk scan QR"
        hidden={!active}
      />
      {!active && (
        <div className="scanner-placeholder">
          <Camera size={34} />
          <strong>Pindai QR tiket peserta</strong>
          <span>Kamera menyala setelah kamu tekan tombol di bawah.</span>
        </div>
      )}
      <button
        className="primary"
        type="button"
        onClick={() => {
          setError('');
          setActive(!active);
        }}
      >
        {active ? <CameraOff size={17} /> : <Camera size={17} />}{' '}
        {active ? 'Matikan kamera' : 'Nyalakan kamera'}
      </button>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
