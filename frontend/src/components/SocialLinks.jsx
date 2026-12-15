import { Facebook, Instagram, Youtube, Linkedin, Twitter, Music2, Star } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.jsx';

// Social icons come from Admin Settings. Empty link = icon hidden,
// so the admin can add/remove any platform without touching code.
const PLATFORMS = [
  ['facebookUrl', 'Facebook', Facebook],
  ['instagramUrl', 'Instagram', Instagram],
  ['youtubeUrl', 'YouTube', Youtube],
  ['linkedinUrl', 'LinkedIn', Linkedin],
  ['tiktokUrl', 'TikTok', Music2],
  ['xUrl', 'X (Twitter)', Twitter],
  ['googleBusinessUrl', 'Google reviews', Star],
];

export default function SocialLinks({ dark = false }) {
  const { settings } = useSettings();
  const links = PLATFORMS.filter(([key]) => settings[key]);
  if (!links.length) return null;
  return (
    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '1rem' }}>
      {links.map(([key, label, Icon]) => (
        <a
          key={key}
          href={settings[key]}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label} (opens in a new tab)`}
          title={label}
          style={{
            width: 42, height: 42, borderRadius: '50%', display: 'grid', placeItems: 'center',
            background: dark ? 'rgba(255,255,255,0.08)' : 'var(--mint)',
            color: dark ? '#fff' : 'var(--teal-strong)',
            border: dark ? '1px solid rgba(255,255,255,0.14)' : '1px solid var(--line)',
          }}
        >
          <Icon size={19} />
        </a>
      ))}
    </div>
  );
}
