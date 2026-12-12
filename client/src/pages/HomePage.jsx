import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { apiError } from "../services/api";
import "./LiveAnk.css";
import "./SocialIcons.css";

const faq = [
  [
    "WHAT IS SATTA MATKA?",
    "Satta Matka is a number-based market results and chart information website.",
  ],
  [
    "WHAT IS MATKA OPEN & MATKA CLOSE?",
    "Open shows the first declared panel and Close shows the final declared panel.",
  ],
  [
    "WHAT IS SATTA CHART ANALYSIS?",
    "Charts help users view historical Jodi and Panel records.",
  ],
  [
    "WHAT ARE SATTA MATKA CHATS?",
    "Community sections for member discussions and daily market information.",
  ],
  [
    "WHICH IS THE BEST WEBSITE TO VIEW SATTA MATTA RESULTS?",
    "Kapil-Matka provides fast and easy-to-read daily market updates.",
  ],
];
const informationalSections = [
  [
    "Introduction to Satta Matka Services",
    [
      "Satta Matka provides players who track the different Matka markets with information on Matka games, updated results, and records of past charts. Modern platforms are designed with data available in a well-organized format to allow visitors to know daily charts, archives, and the gameplay of various markets.",
      "Kapil-Matka.Net displays information, including open-close results and old charts, in a clear, readable format. Satta Matka services are convenient, with digital access available anytime, anywhere, on mobile or desktop.",
      "Get updated data charts, matka tips, and easy navigation. Matka-related platforms provide users with easy access to review records, learn about formats, and find information without confusion.",
      "Satta Matka Kalyan information can be found online, and people can browse Online Matka Results on their mobile devices.",
      "We have designed our site to be accessible to people who need easy-to-understand information about DP Boss Satta Matka, Kalyan Matka, and other popular markets. We use simple language so that updates are easy to understand.",
      "This site also features live market results, Golden Ank and Final Ank updates, market timings, Jodi and Panel charts, and separate Guessing and Experts forums.",
    ],
  ],
  [
    "History of Satta Matka",
    [
      "Satta Matka dates back to a few decades, when theoretical activities were associated with cotton rate announcements in the trading exchanges. Participants would forecast opening and closing rates, and the format has now changed to a numerical one. Over time, the practice evolved into a more systematic form in which the numbers were chosen and the results announced at regular intervals.",
      "With technological advancements, the paper-based nature was moved to an online platform, making the information easily accessible. Matka nowadays is traced most often via Satta Matka sites, which keep result records and archives of charts, using a system that has shifted to digital exchanges and no longer relies on physical exchange.",
    ],
  ],
  [
    "Knowledge of Satta Matka",
    [
      "It is very important to know the language and the structure of Satta Matka markets. Understanding terms such as single numbers, number of jodi, and combination of patti, as well as how Satta results are presented in charts, is usually part of the knowledge.",
      "Users tend to pay attention to how historical data is organized, how different markets differ, and how to interpret records properly. This knowledge can help visitors navigate platforms, compare past results, and learn the format used to present them.",
    ],
  ],
  [
    "Best Website to Check Satta Matka Results",
    [
      "Kapil-Matka.Net presents Satta Matka Kalyan results in a clear format. We aim to keep results easy to read, refresh available updates regularly, maintain historical charts, and organize information by market. Mobile-friendly pages and structured charts make the information easier to browse.",
      "Visitors can view the Today Live Matka Result section, market timings, and daily updates for markets such as Kalyan, Main Bazar, and others listed on this site.",
      "Matka charts help users view past numbers in a table format. Visitors can open available market charts and switch between Jodi and Panel views.",
    ],
  ],
  [
    "Satta Matka Technique",
    [
      'The Satta Matka "Technique" simply means knowledge of how results are organized and how charts display historical information. Some users take time to learn how to use charts, where to find numbers, and how various markets present their records.',
      "This is an approach to understanding schedules and the numbers recorded over time; past results do not guarantee or predict future results.",
      "Our Satta Matka Kalyan pages present these structures to help visitors read charts and understand the information displayed.",
    ],
  ],
  [
    "SATTA NUMBER TRICK TODAY",
    [
      "Daily references commonly focus on number formats or chart observations with the current data. These information-based sections compare historical figures and show how results have appeared at various times. Organized chart records help visitors explore the available information systematically.",
    ],
  ],
  [
    "Type of Satta Matka",
    [
      "Matka systems use several formats, characterized by the arrangement and display of numbers. These typically include single numbers, 2-digit doubles called jodi, and 3-digit groups called patti or panna. Each format has its own approach to chart presentation and results. Knowing these distinctions helps visitors interpret data and browse records across markets. This site provides Matka charts, Jodi charts, Panel charts, and market result pages.",
    ],
  ],
  [
    "Different Variants of Matka Games",
    [
      "Multiple Satta market variants have their own schedules and formats. Common markets include Kalyan Matka, Milan Market, Rajdhani Matka Market, Time Bazar Market, and Main Bazar Satta Matka. Their results are presented in market listings and charts, allowing visitors to switch between markets and review their records.",
    ],
  ],
  [
    "Fastest Satta Matka Website",
    [
      "Fast access to information matters. This site organizes market results, chart links, and forum sections for mobile and desktop browsing. Visitors can switch between sections and view available Online Matka Results in one place.",
    ],
  ],
  [
    "Looking for Free Kalyan Matka Tips?",
    [
      "Many visitors look for chart-reading, terminology, and market information. Educational sections can explain how records are kept, how chart formats are interpreted, and how result structures are presented.",
      "At Kapil-Matka.Net, visitors can explore market charts, daily result updates, and community discussions in the Guessing Forum.",
      "You can also check market results and chart updates available on this site.",
    ],
  ],
  [
    "Profitable Matka Game with Fast Money",
    [
      "Profitability is not assured, and number-based speculative activities can involve financial loss. No chart or technique can guarantee fast money or a winning result. Consider the legal and financial implications carefully before taking part.",
    ],
  ],
  [
    "Indian People and Satta Matka",
    [
      "Satta Matka has become a widely discussed topic, and people often look for market information, updates, and historical charts. This site organizes those materials so visitors can browse market records and learn how results are presented.",
    ],
  ],
  [
    "Fun Facts About Kalyan Satta Matka",
    [
      "Matka charts group results by market and date, helping visitors browse older entries. Commonly viewed markets include Milan Day, Milan Night, Kalyan, Main Bazar, and other market listings.",
      "Jodi and Panel charts display different number formats. Visitors can open a market chart from the live market list and choose the available chart view.",
    ],
  ],
  [
    "Funding Source",
    [
      "Matka should not be treated as a dependable source of income. Results are uncertain, and taking part can involve financial loss. Be cautious of claims that promise cash prizes, certain wins, or guaranteed returns.",
    ],
  ],
  [
    "Accurate and Quick Results",
    [
      "The home page brings available live results and market timings together. Each market also links to its Jodi and Panel charts, where visitors can browse historical records and select a date range.",
    ],
  ],
];
function normalizeMarketName(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
const MARKET_CACHE_KEY = "kapil-matka:home-markets";
const LIVE_CACHE_KEY = "kapil-matka:home-live-results";
function readHomeCache(key) {
  try {
    const cached = JSON.parse(window.localStorage.getItem(key));
    return cached &&
      typeof cached.updatedAt === "number" &&
      cached.data !== undefined
      ? cached
      : null;
  } catch {
    return null;
  }
}
function writeHomeCache(key, data) {
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ data, updatedAt: Date.now() }),
    );
  } catch {}
}
export default function HomePage() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const forum = params.get("forum");
    const postId = params.get("post");
    if (
      !["guessing", "experts"].includes(forum) ||
      !/^[a-f\d]{24}$/i.test(postId || "")
    )
      return;
    navigate(`/${forum}-forum#post-${encodeURIComponent(postId)}`, {
      replace: true,
    });
  }, [location.search, navigate]);
  const cachedMarkets = readHomeCache(MARKET_CACHE_KEY);
  const marketsQuery = useQuery({
    queryKey: ["home-markets"],
    queryFn: async () => {
      const res = await api.get("/markets");
      const data = res.data.data.markets || [];
      writeHomeCache(MARKET_CACHE_KEY, data);
      return data;
    },
    initialData: cachedMarkets?.data,
    initialDataUpdatedAt: cachedMarkets?.updatedAt,
    staleTime: 30000,
    refetchInterval: 300000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
  const cachedLive = readHomeCache(LIVE_CACHE_KEY);
  const liveQuery = useQuery({
    queryKey: ["home-live-results"],
    queryFn: async () => {
      const res = await api.get("/results/live");
      const data = res.data.data;
      writeHomeCache(LIVE_CACHE_KEY, data);
      return data;
    },
    initialData: cachedLive?.data,
    initialDataUpdatedAt: cachedLive?.updatedAt,
    staleTime: 15000,
    refetchInterval: (query) => query.state.data?.pollIntervalMs || 60000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
  const weeklyChartsQuery = useQuery({
    queryKey: ["weekly-charts"],
    queryFn: async () => {
      const res = await api.get("/weekly-charts");
      return res.data.data;
    },
    staleTime: 60000,
    refetchInterval: 300000,
    refetchOnWindowFocus: true,
  });
  const freeGameQuery = useQuery({
    queryKey: ["free-game-sections"],
    queryFn: async () => {
      const res = await api.get("/free-games");
      return res.data.data.sections || [];
    },
    staleTime: 30000,
    refetchInterval: 60000,
  });
  const noticeBoardQuery = useQuery({
    queryKey: ["notice-board"],
    queryFn: async () => {
      const res = await api.get("/notice-board");
      return res.data.data.noticeBoard;
    },
    staleTime: 30000,
  });
  const socialContactsQuery = useQuery({
    queryKey: ["social-contacts"],
    queryFn: async () => {
      const res = await api.get("/social-contacts");
      return res.data.data.socialContacts;
    },
    staleTime: 300000,
  });
  const markets = marketsQuery.data || [];
  const liveResults = liveQuery.data?.entries || [];
  const freeGameSections = freeGameQuery.data || [];
  const noticeBoard = noticeBoardQuery.data;
  const luckyNumberDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());
  const marketsLoading = marketsQuery.isPending && !marketsQuery.data;
  const marketsError =
    marketsQuery.isError && !markets.length ? apiError(marketsQuery.error) : "";
  const liveLoading = liveQuery.isPending && !liveQuery.data;
  const liveError =
    liveQuery.isError && !liveQuery.data ? apiError(liveQuery.error) : "";
  const goldenAnk = liveResults.find((entry) => entry.key === "golden-ank");
  const finalAnk = liveResults.find((entry) => entry.key === "final-ank");
  const marketResults = liveResults.filter(
    (entry) => entry.key !== "golden-ank" && entry.key !== "final-ank",
  );
  return (
    <div>
      {/* <div className="brand-bar"><Link className="brand" to="/">Satta-<span>Matkaz</span>.com</Link></div>
  <div className="nav-band"><Link to="/">HOME</Link><Link to="/guessing-forum">CHART</Link><Link to="/account">TRACK</Link></div> */}
      <div className="green-strip">
        Kapil-Matka.Net is the top-rated Satta Matka platform in India.
        <br />
        We offer latest satta results, charts and market insights.
      </div>
      <div className="ticker">
        <div className="subnav-strip live-lucky-heading">
          <strong>Today Matka Lucky Number</strong>
          <time>{luckyNumberDate}</time>
        </div>
        <div className="live-ank-grid">
          <div className="ticker-card live-ank-card live-shubhank-card">
            <strong>Shubhank</strong>
            <div className="result live-golden-ank">
              {goldenAnk?.result || "Loading..."}
            </div>
          </div>
          <div className="ticker-card live-ank-card">
            <strong>Final Ank</strong>
            <div className="live-final-ank-viewport">
              <div className="live-final-ank-track">
                {[0, 1].map((copy) => (
                  <div
                    className="live-final-ank-content"
                    key={copy}
                    aria-hidden={copy === 1 || undefined}
                  >
                    {(finalAnk?.result ||
                      (marketsLoading
                        ? "Loading..."
                        : "No configured market results"))
                      .split("\n")
                      .map((line, index) => (
                        <div key={index}>{line}</div>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="subnav-strip">!! LIVE RESULT !!</div>
        <section
          className="market-list live-result-list"
          aria-label="Live results"
        >
          {liveLoading && liveResults.length === 0 && (
            <div className="market-row matak-result live-result-row">
              <strong className="market-name">LIVE RESULT</strong>
              <div className="result">Loading...</div>
            </div>
          )}
          {liveError && liveResults.length === 0 && (
            <div className="market-row matak-result live-result-row">
              <strong className="market-name">LIVE RESULT</strong>
              <div className="result">{liveError}</div>
              <button
                className="live-result-refresh"
                onClick={() => liveQuery.refetch()}
              >
                Retry
              </button>
            </div>
          )}
          {!liveLoading && !liveError && liveResults.length === 0 && (
            <div className="market-row matak-result live-result-row">
              <strong className="market-name">LIVE RESULT</strong>
              <div className="result">No live results are available.</div>
              <button
                className="live-result-refresh"
                onClick={() => liveQuery.refetch()}
              >
                Refresh
              </button>
            </div>
          )}
          {marketResults.map((entry, index) => (
            <div
              className="market-row matak-result live-result-row"
              key={`${entry.key}-${index}`}
            >
              <strong className="market-name">
                {entry.name.toUpperCase()}
              </strong>
              <div className="result">{entry.result || "Loading..."}</div>
              <button
                className="live-result-refresh"
                aria-label={`Refresh live results for ${entry.name}`}
                onClick={() => liveQuery.refetch()}
                disabled={liveQuery.isFetching}
              >
                {liveQuery.isFetching ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          ))}
        </section>
      </div>

      <div className="SattaMatka_Advance">
        <h3 className="commonHead padding" style={{ border: "none" }}>
          📋 NOTICE BOARD
        </h3>
        <p className="notice-board-content">{noticeBoard?.content || ""}</p>
        <div className="contact-buttons">
          <a
            href={
              noticeBoard?.phoneNumber
                ? `tel:${noticeBoard.phoneNumber}`
                : undefined
            }
            className="btn call"
            aria-disabled={!noticeBoard?.phoneNumber}
            tabIndex={noticeBoard?.phoneNumber ? 0 : -1}
          >
            Call Now
          </a>
        </div>
        {noticeBoard?.footerText && (
          <>
            <b>{noticeBoard.footerText}</b>
            <br />
          </>
        )}
      </div>
      <div className="subnav-strip">TODAY LIVE MATKA RESULT</div>
      <section className="market-list">
        {marketsLoading && (
          <div className="market-row loading-text">Loading markets...</div>
        )}
        {marketsError && (
          <div className="market-row error-text">
            {marketsError}{" "}
            <button
              className="secondary-btn"
              onClick={() => marketsQuery.refetch()}
            >
              Retry
            </button>
          </div>
        )}
        {!marketsLoading && !marketsError && markets.length === 0 && (
          <div className="market-row">No markets available.</div>
        )}
        {markets.map((m) => {
          const r = m.result;
          const schedule =
            m.schedule ||
            m.days ||
            (m.slug === "time-bazar" ? "Mon-Sat" : "Daily");
          return (
            <div
              className={`market-row matak-result${m.isHighlighted ? " is-highlighted" : ""}`}
              key={m.slug}
            >
              <Link className="market-name" to={`/markets/${m.slug}/chart`}>
                {m.name.toUpperCase()}
              </Link>
              <div className="result">
                {r
                  ? `${r.openPanel || "---"}-${r.jodi || "--"}-${r.closePanel || "---"}`
                  : "---"}
              </div>
              <div className="market-day">{schedule}</div>
              <div className="time">
                {m.openTime || ""}
                {m.openTime && m.closeTime ? " " : ""}
                {m.closeTime || ""}
              </div>
              <Link
                className="market-chart-link jodi-chart-link"
                to={`/markets/${m.slug}/chart?mode=jodi`}
              >
                Jodi
              </Link>
              <Link
                className="market-chart-link panel-chart-link"
                to={`/markets/${m.slug}/chart?mode=panel`}
              >
                Panel
              </Link>
              {m.highlightDetails && (
                <div
                  className="market-highlight-details"
                  dangerouslySetInnerHTML={{ __html: m.highlightDetails }}
                />
              )}
            </div>
          );
        })}
      </section>
      <div className="chart-section">
        <div className="chart-heading">DAILY GAMES ZONE</div>
      </div>
      <div className="shortcut-grid">
        <Link to="/guessing-forum">Guessing Forum</Link>
        <Link to="/experts-forum">Expert Forum</Link>
        {/* <Link to="/markets/kalyan/chart">
          Weekly Ank Jodi &amp; Patti Chart
        </Link> */}
        {/* <Link to="/markets/milan-day/chart">All Matka Charts</Link> */}
        {/* <Link to="/markets/rajdhani-night/chart">220 Patti Charts</Link> */}
      </div>
      {weeklyChartsQuery.isPending && (
        <div className="chart-box weekly-chart-status">Loading weekly charts...</div>
      )}
      {weeklyChartsQuery.isError && (
        <div className="chart-box weekly-chart-status" role="alert">
          Weekly charts are temporarily unavailable.
          <button className="secondary-btn" onClick={() => weeklyChartsQuery.refetch()}>Retry</button>
        </div>
      )}
      {!weeklyChartsQuery.isPending && !weeklyChartsQuery.isError && (weeklyChartsQuery.data?.charts || []).map(chart => (
        <section className="weekly-chart-section" key={chart.type}>
          <div className="subnav-strip">{chart.title}</div>
          <div className="chart-box weekly-chart-box">
            {chart.lines.map((line, index) => <div key={`${chart.type}-${index}`}>{line}</div>)}
          </div>
        </section>
      ))}
      {!weeklyChartsQuery.isPending && !weeklyChartsQuery.isError && !(weeklyChartsQuery.data?.charts || []).length && (
        <div className="chart-box weekly-chart-status">Weekly charts will appear after the scheduled update.</div>
      )}

      <div className="freeContainer margin-top">
        <div className="Matka_Daily_Game_zone">
          <h2 className="commonHead">FREE OPEN CLOSE GAME ZONE</h2>
        </div>
        {freeGameQuery.isPending && (
          <div className="freeCommon margin-top">
            <ul>
              <li>Loading game sections...</li>
            </ul>
          </div>
        )}
        {freeGameQuery.isError && (
          <div className="freeCommon margin-top">
            <ul>
              <li>Unable to load game sections.</li>
              <li>
                <button
                  className="secondary-btn"
                  onClick={() => freeGameQuery.refetch()}
                >
                  Retry
                </button>
              </li>
            </ul>
          </div>
        )}
        {freeGameSections.map((section) => (
          <div className="freeCommon margin-top" key={section._id}>
            <ul>
              <li>{section.date?.split("-").reverse().join("-")}</li>
              <li className="freeHeading">{section.title}</li>
              {section.notice && (
                <li className="freeNotice">
                  {/^free\b/i.test(section.notice) ? (
                    <>
                      <span className="blinking1">
                        {section.notice.match(/^free/i)[0]}
                      </span>
                      {section.notice.slice(
                        section.notice.match(/^free/i)[0].length,
                      )}
                    </>
                  ) : (
                    section.notice
                  )}
                </li>
              )}
              <li className="openClose">{section.label || "OPEN TO CLOSE"}</li>
              {(section.rows || []).map((row, rowIndex) => (
                <li className="ank" key={`${section._id}-row-${rowIndex}`}>
                  {row.map((value, valueIndex) => (
                    <span key={`${section._id}-${rowIndex}-${valueIndex}`}>
                      [ {value} ]
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!freeGameQuery.isPending &&
          !freeGameQuery.isError &&
          freeGameSections.length === 0 && (
            <div className="freeCommon margin-top">
              <ul>
                <li>No game sections are available.</li>
              </ul>
            </div>
          )}
      </div>

      <section className="home-chart-links" aria-label="Market charts">
        <div className="Matka_Daily_Game_zone">
          <h2 className="commonHead">SATTA MATKA JODI CHART</h2>
        </div>
        {marketsLoading && (
          <div className="Matka_Chart_zone_link">Loading markets...</div>
        )}
        {marketsError && (
          <div className="Matka_Chart_zone_link">{marketsError}</div>
        )}
        {!marketsLoading &&
          !marketsError &&
          markets.map((market) => (
            <div className="Matka_Chart_zone_link" key={`jodi-${market.slug}`}>
              <Link to={`/markets/${market.slug}/chart?mode=jodi`}>
                {market.name} Chart
              </Link>
            </div>
          ))}

        <div className="Matka_Daily_Game_zone">
          <h2 className="commonHead">MATKA PANEL CHART</h2>
        </div>
        {marketsLoading && (
          <div className="Matka_Chart_zone_link">Loading markets...</div>
        )}
        {marketsError && (
          <div className="Matka_Chart_zone_link">{marketsError}</div>
        )}
        {!marketsLoading &&
          !marketsError &&
          markets.map((market) => (
            <div className="Matka_Chart_zone_link" key={`panel-${market.slug}`}>
              <Link to={`/markets/${market.slug}/chart?mode=panel`}>
                {market.name} Panel Chart
              </Link>
            </div>
          ))}
      </section>
      <div className="info-block">
        <h3>The Kalyan Matka market</h3>
        <p>
          India's leading source for educational Matka charts and daily market
          updates.
        </p>
      </div>
      <div className="info-block">
        <h3>Fun Facts About Kalyan Satta Matka</h3>
        <p>
          Charts and results are displayed for informational and educational
          purposes.
        </p>
      </div>
      <div className="info-block">
        <h3>Funding source</h3>
        <p>
          Explore market information while following local laws and regulations.
        </p>
      </div>
      <div className="info-block">
        <h3>Accurate and quick results</h3>
        <p>
          Fast, clear and reliable presentation of publicly available historical
          records.
        </p>
      </div>
      <section
        className="matka-information"
        aria-label="Matka market information"
      >
        {informationalSections.map(([title, paragraphs]) => (
          <article className="matka-information-section" key={title}>
            <h2>{title}</h2>
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </article>
        ))}
      </section>
      <section>
        {faq.map(([q, a]) => (
          <details className="faq-item" key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <div className="about-copy">
        Kapil-Matka.Net is the No. 1 informative Satta Matka platform. Our clean
        and easy-to-use layout makes results, charts and market information
        simple to explore.
      </div>
      <div className="disclaimer">
        ** DISCLAIMER **
        <br />
        This website is provided for informational and educational purposes
        only.
      </div>
      <div
        className="social-contact-icons"
        aria-label="Social contact platforms"
      >
        <a
          className="social-contact-icon whatsapp-icon"
          href={
            socialContactsQuery.data?.whatsappNumber
              ? `https://wa.me/${socialContactsQuery.data.whatsappNumber.replace(/\D/g, "")}`
              : undefined
          }
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact us on WhatsApp"
          aria-disabled={!socialContactsQuery.data?.whatsappNumber}
          tabIndex={socialContactsQuery.data?.whatsappNumber ? 0 : -1}
          title={
            socialContactsQuery.data?.whatsappNumber
              ? "Contact us on WhatsApp"
              : "WhatsApp number not configured"
          }
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3.2A12.6 12.6 0 0 0 5.2 22.3L3.5 28.5l6.3-1.6A12.6 12.6 0 1 0 16 3.2Zm0 22.9c-2 0-3.9-.5-5.6-1.6l-.4-.2-3.7 1 1-3.6-.3-.4a10.3 10.3 0 1 1 9 4.8Zm5.7-7.7c-.3-.1-1.8-.9-2.1-1s-.5-.1-.7.2-.8 1-1 1.2-.4.2-.7.1a8.4 8.4 0 0 1-2.5-1.5 9.2 9.2 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.8s1.2 3.2 1.4 3.4a11.5 11.5 0 0 0 4.4 4c.6.2 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4 0-.2-.2-.3-.5-.4Z" />
          </svg>
        </a>
        <a
          className="social-contact-icon telegram-icon"
          href={socialContactsQuery.data?.telegramChannelUrl || undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open our Telegram channel"
          aria-disabled={!socialContactsQuery.data?.telegramChannelUrl}
          tabIndex={socialContactsQuery.data?.telegramChannelUrl ? 0 : -1}
          title={
            socialContactsQuery.data?.telegramChannelUrl
              ? "Open our Telegram channel"
              : "Telegram channel not configured"
          }
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M27.5 5.2 23.8 26c-.3 1.5-1.1 1.9-2.3 1.2l-6.4-4.7-3.1 3c-.3.3-.6.6-1.2.6l.5-6.5 11.8-10.7c.5-.5-.1-.7-.7-.3L7.8 17.8l-6.3-2c-1.4-.4-1.4-1.4.3-2L26.4 4c1.2-.4 2.2.3 1.1 1.2Z" />
          </svg>
        </a>
      </div>
      {/* <footer className="footer-main"><div className="footer-links"><Link to="/">TRICK</Link> <Link to="/markets/kalyan/chart">MATKA CHART</Link> <Link to="/">SITEMAP</Link></div><div><Link to="/">ABOUT US</Link> &nbsp; <Link to="/">TERMS &amp; CONDITIONS</Link> &nbsp; <Link to="/">PRIVACY POLICY</Link> &nbsp; <Link to="/account">CONTACT</Link></div><div className="footer-card"><b>Kapil-Matka.Net</b><span>ALL RIGHTS RESERVED (2026)</span><strong>SITE OWNER<br/>Kapil Sir</strong></div></footer> */}
    </div>
  );
}
