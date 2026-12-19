import { Link } from 'react-router-dom';

const postingRules = [
  '2 OPEN YA CLOSE',
  '6 JODI',
  'AUR 8 PANNA',
  'AUR RESULT TIME SE 20 MIN PHELE GAME POST KARNA HOGA....!!!!',
  'Dont Mention Date Or Time In Your Post.',
];

const expertPointSystem = [
  { label: '1 Ank Open Ya Close post pe', points: '50 Point' },
  { label: '2 Ank Open Ya Close post pe', points: '25 Point' },
  { label: '1 Ank se 2 Jodi post pe', points: '100 Point' },
  { label: '1 Ank se 3 Jodi post pe', points: '50 Point' },
  { label: '1 Ank se 2 Panel post pe', points: '100 Point' },
  { label: '1 Ank se 3 Panel post pe', points: '50 Point' },
];

export default function ForumRulesPanel({ experts = false, showLink = true }) {
  const forumName = experts ? 'expert' : 'guessing';

  return (
    <section className={`forum-rules-panel${showLink ? '' : ' is-full-page'}`}>
      <div className="forum-rules-heading">
        <span className="forum-rules-icon" aria-hidden="true">📌</span>
        <div>
          <h2>Posting Rules</h2>
          <p>Please follow these rules when posting in the {forumName} forum.</p>
        </div>
      </div>
      <ol className="forum-rules-list">
        {postingRules.map(rule => <li key={rule}>{rule}</li>)}
      </ol>
      {experts && (
        <div className="expert-points-panel">
          <div className="expert-points-banner">
            Earn <strong>₹500 Free Game Play</strong> — Follow These Point System Rules!
          </div>
          <div className="expert-points-heading">
            <span aria-hidden="true">🏆</span>
            <div>
              <h3>Expert Forum Posting Point System</h3>
              <p>How to earn reward points and qualify for the weekly Top 5 winners list.</p>
            </div>
          </div>
          <ul className="expert-points-list">
            {expertPointSystem.map(item => (
              <li key={item.label}>
                <span>👉 {item.label}</span>
                <strong className="expert-point-badge">{item.points}</strong>
              </li>
            ))}
          </ul>
          <p className="expert-points-note">
            Jiska highest point hoga Top 5 guesser name har <strong>Monday</strong> top par highlight hoga aur week me milega <strong>₹500 Free Game Play</strong>. Top 5 me aane ke liye kam se kam <strong>100 points</strong> zaroori hai.
          </p>
        </div>
      )}
      {showLink && (
        <Link className="forum-rules-link" to={`/${experts ? 'experts' : 'guessing'}-forum/rules`}>
          Click to read full {forumName} forum rules
          <span aria-hidden="true"> →</span>
        </Link>
      )}
    </section>
  );
}
