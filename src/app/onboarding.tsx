import { ProfileForm } from '@/components/ProfileForm';
import { t } from '@/i18n';

// Shown right after sign-up. Once the profile is saved, the root layout's
// guard switches the user to the main tabs automatically.
export default function Onboarding() {
  return <ProfileForm submitLabel={t('pf.start')} onSaved={() => {}} />;
}
