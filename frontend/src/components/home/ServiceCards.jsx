import { ShieldAlert, Brain, HeartHandshake, Sprout, Activity, Briefcase } from 'lucide-react';

export const SERVICES = [
  {
    icon: ShieldAlert,
    title: 'Trauma & Psychosocial Wellbeing',
    text: 'Specialized trauma-informed care for complex trauma, PTSD, childhood adversity, abuse recovery, and post-crisis healing.',
  },
  {
    icon: Brain,
    title: 'Anxiety & Major Depression',
    text: 'Evidence-based Cognitive Behavioral Therapy (CBT) and Acceptance & Commitment Therapy (ACT) for anxiety, panic, and depression.',
  },
  {
    icon: Sprout,
    title: 'Grief & Loss Counseling',
    text: 'Compassionate, structured support to process bereavement, major life transitions, and critical health or personal crises.',
  },
  {
    icon: HeartHandshake,
    title: 'Relationship & Family Therapy',
    text: 'Discreet counseling for couples, family dynamics, interpersonal boundaries, and adolescent emotional wellbeing.',
  },
  {
    icon: Activity,
    title: 'Mindfulness & Mind–Body Care',
    text: 'Integrative emotional regulation combining Positive Affect Treatment (PAT), grounding, and mindfulness-based therapy.',
  },
  {
    icon: Briefcase,
    title: 'Executive & Life Mentoring',
    text: 'Confidential 40-minute private mentoring for executives, entrepreneurs, and diplomats navigating high-pressure leadership.',
  },
];

export default function ServiceCards({ limit }) {
  return (
    <div className="cards">
      {SERVICES.slice(0, limit || SERVICES.length).map(({ icon: Icon, title, text }) => (
        <article className="card" key={title}>
          <div className="icon"><Icon aria-hidden="true" /></div>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}