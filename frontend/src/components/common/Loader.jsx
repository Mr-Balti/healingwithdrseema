// Professional full-screen loader: clinic logo in the centre of the screen
// with a spinner ring around it, like a native app splash screen.
export default function Loader({ label = 'Loading…' }) {
  return (
    <div className="app-loader" role="status" aria-label={label}>
      <div className="app-loader-logo">
        <img src="/images/logo.webp" alt="" width="96" height="96" />
        <span className="app-loader-ring" aria-hidden="true" />
      </div>
      <p>{label}</p>
    </div>
  );
}
