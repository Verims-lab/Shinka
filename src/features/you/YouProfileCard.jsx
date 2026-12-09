import ShinkaButton from '@/components/shinka/ShinkaButton';
import ShinkaCard from '@/components/shinka/ShinkaCard';
import ProfileEditor from './ProfileEditor';
import { formatYouBirthDate } from './youBirthDate';

const FIELDS = { display_name: 'display_name', birth_date: 'birth_date', birth_time: 'birth_time', birthplace_name: 'birthplace', sun_sign_code: 'sun' };

export default function YouProfileCard({ state, language, copy, placeRequest, blocked, waiting, editButton }) {
  const { value: { profile }, controller, busy, error, editing, result } = state;
  const birthDate = formatYouBirthDate(profile.birth_date, language);
  return <ShinkaCard title={copy('profile')}>
    {editing ? <ProfileEditor state={state} language={language} placeRequest={placeRequest} blocked={blocked} waiting={waiting}/> : <div className="space-y-4">
      <dl className="space-y-3">{Object.entries(FIELDS).map(([key, label]) => <div key={key}>
        <dt className="text-shinka-caption">{copy(label)}</dt>
        <dd className="break-words">{key === 'birth_date' ? (birthDate ? <time dateTime={profile.birth_date}>{birthDate}</time> : '—') : key === 'sun_sign_code' ? copy(profile[key]) : profile[key] ?? '—'}</dd>
      </div>)}</dl>
      <ShinkaButton variant="secondary" disabled={busy || !!error?.unknown} ref={editButton} onClick={controller.edit}>{copy('edit')}</ShinkaButton>
    </div>}
    <p role="status" data-you-profile-status className={result === 'profile' ? 'mt-3 text-shinka-body text-shinka-plum-deep' : 'sr-only'}>{result === 'profile' ? copy('saved') : ''}</p>
  </ShinkaCard>;
}