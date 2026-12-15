import ServiceCards from '../components/home/ServiceCards.jsx';
import Button from '../components/common/Button.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
export default function Services() {
  const { settings } = useSettings();
  return (
    <>
      <div className="page-head"><div className="container"><h1>{settings.servicesTitle || 'Clinical & Psychological Services'}</h1><p>{settings.servicesSubtitle || 'Comprehensive, specialized psychological care provided by Dr. Seema.'}</p></div></div>
      <div className="container page-body">
        <ServiceCards />
        <p style={{ marginTop: '2rem' }}><Button to="/book">Book a Consultation with Dr. Seema</Button></p>
      </div>
    </>
  );
}
