import { useState } from 'react';
import { BookOpen, ExternalLink, ZoomIn, ZoomOut } from 'lucide-react';
import CenteredDialog from '../CenteredDialog';
import pages from './brochurePages.json';
import './event-brochure.css';

const assets = `${import.meta.env.BASE_URL}brochures/mabit-pemuda-mta/`;

export default function EventBrochure({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const officialEvent =
    slug === 'mabit-pemuda-mta' || slug === 'mabit-pemuda-depok';
  const localTestEvent = import.meta.env.DEV && slug === 'test-mabit-mta';
  if (!officialEvent && !localTestEvent) return null;

  return (
    <>
      <button
        type="button"
        className="secondary agenda-trigger brochure-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setZoomed(false);
          setOpen(true);
        }}
      >
        <BookOpen size={17} aria-hidden="true" /> Baca brosur
      </button>
      {open && (
        <CenteredDialog title="Brosur Mabit" onClose={() => setOpen(false)}>
          <div className="brochure-controls">
            <button
              type="button"
              className="secondary"
              aria-pressed={zoomed}
              onClick={() => setZoomed((value) => !value)}
            >
              {zoomed ? (
                <ZoomOut size={16} aria-hidden="true" />
              ) : (
                <ZoomIn size={16} aria-hidden="true" />
              )}
              {zoomed ? 'Perkecil' : 'Perbesar'}
            </button>
            <a
              className="secondary"
              href={`${assets}brosur-mabit.pdf`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={16} aria-hidden="true" /> Buka PDF asli
            </a>
          </div>
          <div
            className="brochure-scroll"
            role="region"
            aria-label="Halaman brosur"
            tabIndex={zoomed ? 0 : undefined}
          >
            <div className={`brochure-pages${zoomed ? ' is-zoomed' : ''}`}>
              {pages.map(({ file, width, height }, index) => (
                <img
                  key={file}
                  src={`${assets}${file}`}
                  alt={`Brosur Awas Kena Replace, halaman ${index + 1} dari ${pages.length}`}
                  width={width}
                  height={height}
                  loading={index ? 'lazy' : 'eager'}
                />
              ))}
            </div>
          </div>
        </CenteredDialog>
      )}
    </>
  );
}
