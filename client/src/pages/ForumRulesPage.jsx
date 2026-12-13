import { Link } from 'react-router-dom';
import ForumRulesPanel from './ForumRulesPanel';
import './ForumPage.css';

const guessingRules = [
  'SABHI GUESSER GUESSING KA POST TIME SE KARE ...POST TIMEING BATA DIYA GAYA HAI EK BAR DYAN SE CHECK KAREA....',
  'SABHI GUESSER ALAG ALAG MARET KA POST ALAG ALAG KARE ..',
  'SABHI GUESSER SUPPORT FAMILY CUT ANK YE SAB BAND KARE ONLY ANK POST KARE ...',
  'SABHI GUESSER CUT YA PALTY PAR APNA POST QUOTE NA KARE ....',
  'SABHI GUESSER DUSRO GUESSER KE POST PAR GALAT YA UNGLI KARNE WALA COMMENT NA KARE ...',
  'SABHI GUESSER WINNER LIST BANEGI USSE WISH AUR THANKS KARE ...',
  'KOI GUESSER YADI LATE HO GYA TO GAME POST NA KARE ....',
  'GUESSING FORUM ME FALTU BAKWAS NA KARE AUR RESULT TIME PAR KOI KACH KACH NA KARE...',
  'GANDE WORDS KA UPYOG NA KARE POSTING ME BHI GANDE WORDS KA PRAYOG NA KARE... CHATING KARNA HAI THO CHAT FORUM USE KARE...',
  'YADI AAP RULE FOLLOW KAR SAKTE HO TO HUM AAPKA SWAGAT KARTE HAI WARNA AB NO WARNING SEEDHA ACTION ...',
  'SBHI GUESSER GAME PASS HONE PAR BAAR BAAR QUOTE NA KARE...',
  'SABHI GUESSER 2 ANK SE JYADA POST NA KARE . AGAR 2 ANK SE JYADA POST KIYA TO ID SEEDHA BLOCK KAR DI JAYEGI ... AUR WINNERS LIST MAI NAAM NAI AYEGA...',
  'SABHI GUESSER RESULT TIME PAR DUSRE MARKET KA GAME POST NA KARE . RESULT KE BAAD AAP APNA GAME POST KARE.',
  'GUESSING FORUM AUR EXPERTS FORUM MAI... KOE APASS MAI GALI GALOCH KAREGA THO SEDHA USKA ID BLOCK.... SABHI GUESSER RULE KO GAUR SE PADH LE .AB KOI SORRY NAHI CHALEGI NA HI KOI WARNING MILEGI .SEEDHA ID BLOCK HOGI. CHAHE WO BADA GUESSER HO YA CHOTA GUESSER . ISSE HAME KOI FARK NAHI PADTA .PUBLIC SEWA KI SITE HAI .',
];

const marketPostingTimes = [
  { market: 'NAVARATAN', open: '11:20 AM', close: '12:20 PM' },
  { market: 'SRIDEVI', open: '11:25 AM', close: '12:25 PM' },
  { market: 'TIME BAZAR', open: '01:00 AM', close: '02:00 PM' },
  { market: 'MILAN DAY', open: '03:05 PM', close: '05:05 PM' },
  { market: 'RAJDHANI DAY', open: '03:00 PM', close: '05:00 PM' },
  { market: 'KALYAN', open: '04:20 PM', close: '06:20 PM' },
  { market: 'SRIDEVI NIGHT', open: '07:00 PM', close: '08:00 PM' },
  { market: 'SUPREME NIGHT', open: '08:30 PM', close: '10:30 PM' },
  { market: 'MILAN NIGHT', open: '09:00 PM', close: '11:00 PM' },
  { market: 'RAJDHANI NIGHT', open: '09:10 PM', close: '11:25 PM' },
  { market: 'MAIN BAZAR', open: '9:20 PM', close: '11:50 PM' },
  { market: 'KALYAN NIGHT', open: '9:20 PM', close: '11:20 PM' },
];

const forumGuidelines = [
  'DO NOT USE BAD WORDS OR ABUSIVE LANGUAGE IN FORUM.',
  'DONT POST YOUR PHONE NUMBERS OR SITE LINKS.',
  'DONT POST GUESSING AT RESULT TIME.',
  'DONT POST WRONG RESULT.',
];

function GuessingForumFullRules() {
  return (
    <div className="guessing-full-rules">
      <section className="guessing-rules-section">
        <div className="guessing-rules-section-heading">
          <span aria-hidden="true">📋</span>
          <div>
            <h2>READ ALL RULES CAREFULLY BELOW</h2>
            <p>Please read and follow every rule before posting in the Guessing Forum.</p>
          </div>
        </div>
        <ol className="guessing-detailed-rules">
          {guessingRules.map((rule, index) => (
            <li key={rule}>
              <span className="guessing-rule-number">RULE NO {index + 1}</span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
        <p className="guessing-rules-warning">
          No sorry and no warning. Rule violations may result in an account block.
        </p>
      </section>

      <section className="guessing-rules-section">
        <div className="guessing-rules-section-heading">
          <span aria-hidden="true">🕒</span>
          <div>
            <h2>LAST TIME FOR POST YOUR GUESSING</h2>
            <p>Post your guess within the market's listed open and close times.</p>
          </div>
        </div>
        <div className="guessing-market-times">
          {marketPostingTimes.map(({ market, open, close }) => (
            <article className="guessing-market-time" key={market}>
              <h3>{market}</h3>
              <p><span>Open</span><strong>{open}</strong></p>
              <p><span>Close</span><strong>{close}</strong></p>
            </article>
          ))}
        </div>
      </section>

      <section className="guessing-rules-section">
        <div className="guessing-rules-section-heading">
          <span aria-hidden="true">🎯</span>
          <div>
            <h2>POSTING RULES</h2>
            <p>Use the required format for your game post.</p>
          </div>
        </div>
        <ul className="guessing-format-rules">
          <li>2 OPEN</li>
          <li>6 JODI</li>
          <li>AUR 8 PANNA</li>
        </ul>
        <div className="guessing-open-fail">
          <h3>AGAR OPEN FAIL HUWA THO...</h3>
          <p>2 CLOSE</p>
          <p>8 PANNA</p>
        </div>
      </section>

      <section className="guessing-rules-section">
        <div className="guessing-rules-section-heading">
          <span aria-hidden="true">🤝</span>
          <div>
            <h2>FORUM GUIDELINES</h2>
            <p>Keep the forum respectful, safe, and useful for everyone.</p>
          </div>
        </div>
        <ol className="guessing-forum-guidelines">
          {forumGuidelines.map((rule, index) => (
            <li key={rule}><span>{index + 1}</span>{rule}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default function ForumRulesPage({ experts = false }) {
  const forumName = experts ? 'Experts Forum' : 'Guessing Forum';
  const forumPath = experts ? '/experts-forum' : '/guessing-forum';

  return (
    <div className="page-wrap forum-page forum-rules-page">
      <section className="forum-hero forum-rules-hero">
        <div className="forum-hero-copy">
          <span className="forum-brand-kicker">SATTA Guessing <span aria-hidden="true">•</span> KAPIL MATKA</span>
          <h1>{forumName} Rules</h1>
          <p>Read the posting rules before sharing in the community.</p>
        </div>
        <Link className="forum-back-link" to={forumPath}>Back to {forumName}</Link>
      </section>
      <ForumRulesPanel experts={experts} showLink={false} />
      {!experts && <GuessingForumFullRules />}
    </div>
  );
}
