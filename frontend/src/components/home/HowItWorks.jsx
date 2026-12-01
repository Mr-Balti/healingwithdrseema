export default function HowItWorks() {
  return (
    <section className="section" aria-labelledby="how-title">
      <div className="container">
        <div className="section-head"><h2 id="how-title">How it works</h2></div>
        <ol className="steps">
          <li>
            <h3>1. Select Mode</h3>
            <p>Choose a private 40-minute Online Video Consultation or In-Clinic Visit (PKR 10,000).</p>
          </li>
          <li>
            <h3>2. 10-Min Slot Hold</h3>
            <p>Select your date and time. Your slot is atomically locked for 10 minutes with a unique hold token.</p>
          </li>
          <li>
            <h3>3. Patient & WhatsApp Info</h3>
            <p>Enter your contact details and check WhatsApp confirmation for instant updates on your phone and email.</p>
          </li>
          <li>
            <h3>4. Pay & Confirm</h3>
            <p>Pay securely via Card, JazzCash, EasyPaisa or Raast.</p>
          </li>
        </ol>
      </div>
    </section>
  );
}
