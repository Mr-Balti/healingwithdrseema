import { useRef, useState } from 'react';
import { UploadCloud, X } from 'lucide-react';

// Drag & drop / click-to-upload image field. The image is resized and
// compressed in the browser, then stored with the clinic settings —
// no external hosting or URL pasting needed.
async function fileToDataUrl(file, maxSize) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', 0.82);
}

export default function ImageUploadField({ label, value, fallback, onChange, maxSize = 1200, round = false }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file) => {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    if (file.size > 12 * 1024 * 1024) { setError('Image is too large (max 12 MB).'); return; }
    try {
      onChange(await fileToDataUrl(file, maxSize));
    } catch {
      setError('Could not read that image. Try a JPG or PNG.');
    }
  };

  return (
    <div>
      <span style={{ display: 'block', fontWeight: 600, marginBottom: '.4rem' }}>{label}</span>
      <div
        role="button"
        tabIndex={0}
        aria-label={`${label}: drag and drop an image, or click to choose a file`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
        style={{
          border: `2px dashed ${dragging ? '#B4925A' : '#D8D2C5'}`,
          background: dragging ? '#F1EDE4' : '#FBF9F4',
          borderRadius: 12, padding: '1rem', textAlign: 'center', cursor: 'pointer',
          transition: 'border-color .2s, background .2s',
        }}
      >
        <img
          src={value || fallback}
          alt={`${label} preview`}
          style={{
            width: round ? 84 : '100%', maxWidth: round ? 84 : 260,
            height: round ? 84 : undefined, aspectRatio: round ? '1' : '4/3',
            objectFit: 'cover', borderRadius: round ? '50%' : 10,
            border: '1px solid #E5E0D5', background: '#fff', margin: '0 auto .6rem', display: 'block',
          }}
        />
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem', fontWeight: 600, color: '#16232E', fontSize: '.92rem' }}>
          <UploadCloud size={17} /> Drag &amp; drop image here, or click to choose
        </span>
        <span style={{ display: 'block', color: 'var(--muted)', fontSize: '.82rem', marginTop: '.25rem' }}>
          JPG/PNG/WebP — resized automatically. Remember to press Save.
        </span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
      />
      {error && <p style={{ color: 'var(--danger)', fontSize: '.88rem', margin: '.4rem 0 0' }}>{error}</p>}
      {value && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ marginTop: '.4rem' }}
          onClick={() => onChange('')}
        >
          <X size={14} /> Remove &amp; use default image
        </button>
      )}
    </div>
  );
}
