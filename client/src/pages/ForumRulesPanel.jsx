import { Link } from 'react-router-dom';

const postingRules = [
  '2 OPEN YA CLOSE',
  '6 JODI',
  'AUR 8 PANNA',
  'AUR RESULT TIME SE 20 MIN PHELE GAME POST KARNA HOGA....!!!!',
  'Dont Mention Date Or Time In Your Post.',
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
      {showLink && (
        <Link className="forum-rules-link" to={`/${experts ? 'experts' : 'guessing'}-forum/rules`}>
          Click to read full {forumName} forum rules
          <span aria-hidden="true"> →</span>
        </Link>
      )}
    </section>
  );
}
