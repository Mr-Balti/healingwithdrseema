// Non-destructive update script for the existing primary consultant profile in MongoDB.
// Updates Dr. Seema Ahmed's credentials, specializations, bio, and PKR 10,000 (40-min) fee without deleting users or appointments.
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Therapist from '../src/models/Therapist.js';
import User from '../src/models/User.js';

const PROFILE_UPDATE = {
  professionalName: 'Dr. Seema Ahmed',
  bio: 'Dr. Seema Ahmed (Ph.D., UK) is a Senior Consultant Clinical Psychologist and Traumatologist with over 20 years of clinical, academic, and international humanitarian experience—including clinical practice with the NHS in Edinburgh, Scotland, MHPSS advisory roles with UNHCR, the World Bank, WHO, and ICRC, and academic supervision at Shifa Tameer-e-Millat University, Islamabad. Offering exclusive, strictly confidential 40-minute private consultations for elite and discerning clientele online and in-clinic in Islamabad.',
  experienceYears: 20,
  specializations: [
    'Clinical Psychology',
    'Trauma & Psychosocial Wellbeing',
    'Complex Trauma & PTSD',
    'Anxiety & Major Depression',
    'Grief & Loss Counseling',
    'Relationship & Family Therapy',
    'Cognitive Behavioral Therapy (CBT)',
    'Acceptance & Commitment Therapy (ACT)',
    'Mindfulness & Trauma-Informed Care',
    'Executive & Life Mentoring',
  ],
  languages: ['English', 'Urdu'],
  onlineFee: 10000,
  clinicFee: 10000,
  clinicAddress: 'Dr. Seema Ahmed Psychological Consultancy Clinic, Suite 402, Executive Healthcare Plaza, F-8 Markaz, Islamabad',
  qualifications: [
    { title: 'Ph.D. in Trauma and Psychosocial Wellbeing', institution: 'Northumbria University, Newcastle upon Tyne, UK' },
    { title: 'M.Sc. in Clinical Psychology', institution: 'University of Peshawar, Pakistan' },
    { title: 'Clinical Practice (NHS Scotland)', institution: 'National Health Service (NHS), Edinburgh, UK' },
    { title: 'Assistant Professor & Clinic Supervisor', institution: 'Shifa Tameer-e-Millat University (STMU), Islamabad' },
    { title: 'International MHPSS Specialist & Consultant', institution: 'UNHCR, World Bank, WHO, ICRC & Global Agencies' },
  ],
};

await connectDB();

try {
  let therapist = await Therapist.findOne({ verificationStatus: 'approved' });
  if (!therapist) therapist = await Therapist.findOne();
  if (!therapist) {
    console.error('[update-consultant] No therapist profile found in database.');
    process.exitCode = 1;
  } else {
    Object.assign(therapist, PROFILE_UPDATE);
    await therapist.save();
    await User.updateOne({ _id: therapist.userId }, { $set: { name: PROFILE_UPDATE.professionalName } });
    console.log(`[update-consultant] Updated "${therapist.professionalName}" (id=${therapist._id}) — Online: PKR ${therapist.onlineFee}, Clinic: PKR ${therapist.clinicFee}`);
  }
} finally {
  await mongoose.disconnect();
}
