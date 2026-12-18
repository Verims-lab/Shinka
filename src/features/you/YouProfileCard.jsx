import ShinkaButton from '@/components/shinka/ShinkaButton';
import ShinkaCard from '@/components/shinka/ShinkaCard';
import ProfileEditor from './ProfileEditor';
import { formatYouBirthDate } from './youBirthDate';
import { placeLabel } from '@/features/profile/placeLabel';
import './youProfile.css';

const FIELDS = { display_name: 'nameLabel', birth_date: 'birth_date', birth_time: 'birthTimeLabel', birthplace_name: 'birthplace', sun_sign_code: 'sun' };

export default function YouProfileCard({ state, language, copy, placeRequest, blocked, waiting, editButton }) {
  const { value: { profile }, controller, busy, error, editing, result } = state;
  const birthDate = formatYouBirthDate(profile.birth_date, language);
  const birthplace = placeLabel(profile, language);
  return <ShinkaCard title={copy('profile')}>
    {editing ? <ProfileEditor state={state} language={language} placeRequest={placeRequest} blocked={blocked} waiting={waiting}/> : <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-x-4 gap-y-3 min-[320px]:grid-cols-2" data-you-profile-summary>{Object.entries(FIELDS).map(([key, label]) => <div key={key} className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
        <dt className="text-shinka-caption text-shinka-muted">{copy(label)}</dt>
        <dd className="text-base font-medium">{key === 'birth_date' ? (birthDate ? <time dateTime={profile.birth_date}>{birthDate}</time> : '—') : key === 'sun_sign_code' ? copy(profile[key]) : key === 'birthplace_name' ? birthplace || '—' : profile[key] ?? '—'}</dd>
      </div>)}</dl>
      <ShinkaButton variant="secondary" className="you-edit-profile" disabled={busy || !!error?.unknown} ref={editButton} onClick={controller.edit}>{copy('edit')}</ShinkaButton>
    </div>}
    <p role="status" data-you-profile-status className={result === 'profile' ? 'mt-3 text-shinka-body text-shinka-plum-deep' : 'sr-only'}>{result === 'profile' ? copy('saved') : ''}</p>
  </ShinkaCard>;
}