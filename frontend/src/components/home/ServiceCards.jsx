import { ShieldAlert, Brain, HeartHandshake, Sprout, Activity, Briefcase, Heart, Sparkles } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext.jsx';

const ICON_MAP = {
  ShieldAlert,
  Brain,
  HeartHandshake,
  Sprout,
  Activity,
  Briefcase,
  Heart,
  Sparkles,
};

export const SERVICES = [
  {
    icon: 'ShieldAlert',
    title: 'Trauma & Psychosocial Wellbeing',
    text: 'Specialized trauma-informed care for complex trauma, PTSD, childhood adversity, abuse recovery, and post-crisis healing.',
  },
  {
    icon: 'Brain',
    title: 'Anxiety & Major Depression',
    text: 'Evidence-based Cognitive Behavioral Therapy (CBT) and Acceptance & Commitment Therapy (ACT) for anxiety, panic, and depression.',
  },
  {
    icon: 'Sprout',
    title: 'Grief & Loss Counseling',
    text: 'Compassionate, structured support to process bereavement, major life transitions, and critical health or personal crises.',
  },
  {
    icon: 'HeartHandshake',
    title: 'Relationship & Family Therapy',
    text: 'Discreet counseling for couples, family dynamics, interpersonal boundaries, and adolescent emotional wellbeing.',
  },
  {
    icon: 'Activity',
    title: 'Mindfulness & Mind–Body Care',
    text: 'Integrative emotional regulation combining Positive Affect Treatment (PAT), grounding, and mindfulness-based therapy.',
  },
  {
    icon: 'Briefcase',
    title: 'Executive & Life Mentoring',
    text: 'Confidential private mentoring for executives, entrepreneurs, and diplomats navigating high-pressure leadership.',
  },
];

export default function ServiceCards({ limit }) {
  const { settings } = useSettings();
  const list = settings.services?.length ? settings.services : SERVICES;

  return (
    <div className="cards">
      {list.slice(0, limit || list.length).map((item) => {
        const Icon = ICON_MAP[item.icon] || Brain;
        return (
          <article className="card" key={item.title}>
            <div className="icon"><Icon aria-hidden="true" /></div>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        );
      })}
    </div>
  );
}
