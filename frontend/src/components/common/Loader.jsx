// Professional full-screen loader: clinic logo in the centre of the screen
// with a spinner ring around it, like a native app splash screen.
import { useSettings } from '../../context/SettingsContext.jsx';

export default function Loader({ label = 'Loading…' }) {
  const { settings } = useSettings();
  return (
    <div className="app-loader" role="status" aria-label={label}>
      <div className="app-loader-logo">
        <img src={settings.logoUrl || '/images/logo.webp'} alt="" width="96" height="96" />
        <span className="app-loader-ring" aria-hidden="true" />
      </div>
      <p>{label}</p>
    </div>
  );
}
