"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, Check, Heart, Share2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useCountUp } from "@/components/recap/use-motion";
import { compactNumber, fullNumber } from "@/lib/format";
import type { RecapSlide } from "@/lib/recap-slides";
import type { RecapMember } from "@/lib/types";

/** Staggers a slide's pieces as they rise in. */
function rise(step: number): CSSProperties {
  return { "--step": step } as CSSProperties;
}

function Kicker({ children, step = 0 }: { children: ReactNode; step?: number }) {
  return <p className="recap-kicker recap-rise" style={rise(step)}>{children}</p>;
}

function CountUp({ value, active, format = fullNumber }: { value: number; active: boolean; format?: (value: number) => string }) {
  const shown = useCountUp(value, active);
  // Screen readers get the final value, not every frame.
  return <><span aria-hidden="true">{format(shown)}</span><span className="sr-only">{format(value)}</span></>;
}

function Award({ icon, label, member, detail, step }: { icon: string; label: string; member: RecapMember; detail: string; step: number }) {
  return (
    <div className="recap-award recap-rise" style={rise(step)}>
      <span className="recap-award-icon" aria-hidden="true">{icon}</span>
      <Avatar name={member.name} initials={member.initials} color={member.color} src={member.avatarUrl} size="md" />
      <span className="recap-award-text">
        <small>{label}</small>
        <strong>{member.name}</strong>
        <span>{detail}</span>
      </span>
    </div>
  );
}

function Bars({ values, highlight, labels, className }: { values: number[]; highlight: number; labels?: string[]; className: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className={`recap-chart ${className} recap-rise`} style={rise(3)} aria-hidden="true">
      <div className="recap-bars">
        {values.map((value, index) => (
          <i key={index} className={index === highlight ? "is-peak" : undefined} style={{ "--h": `${Math.max(3, (value / max) * 100)}%`, "--bar": index } as CSSProperties} />
        ))}
      </div>
      {labels && (
        <div className="recap-bar-labels">
          {values.map((_, index) => <b key={index}>{labels[index] ?? ""}</b>)}
        </div>
      )}
    </div>
  );
}

function ShareButton({ title, label }: { title: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    // The shared link opens each reader's own Recap, so drop the member choice.
    const link = new URL(window.location.href);
    link.searchParams.delete("member");
    const url = link.toString();
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }
  return (
    <button type="button" className="recap-button" onClick={share}>
      {copied ? <><Check size={17} aria-hidden="true" />Link copied</> : <><Share2 size={17} aria-hidden="true" />{label}</>}
    </button>
  );
}

function argmax(values: number[]): number {
  return values.reduce((best, value, index) => (value > values[best] ? index : best), 0);
}

const HOUR_LABELS = Array.from({ length: 24 }, (_, hour) => (hour === 0 ? "12a" : hour === 6 ? "6a" : hour === 12 ? "12p" : hour === 18 ? "6p" : ""));

export function RecapSlideView({ slide, active, adminHref }: { slide: RecapSlide; active: boolean; adminHref: string }) {
  return (
    <div className="recap-slide-body">
      <SlideContent slide={slide} active={active} adminHref={adminHref} />
    </div>
  );
}

function SlideContent({ slide, active, adminHref }: { slide: RecapSlide; active: boolean; adminHref: string }) {
  switch (slide.kind) {
    case "intro":
      return (
        <div className="recap-center">
          <Kicker>{slide.groupName}</Kicker>
          <p className={`${slide.periodLabel.length > 6 ? "recap-big" : "recap-mega"} recap-rise`} style={rise(1)}>{slide.periodLabel}</p>
          <h2 className="recap-title recap-rise" style={rise(2)}>{slide.personal ? "Your Recap" : "Recap"}</h2>
          <p className="recap-line recap-rise" style={rise(4)}>{slide.personal ? "Your messages, likes and late nights, by the numbers." : "Every message, like and late-night rant, by the numbers."}</p>
          <p className="recap-hint recap-rise" style={rise(6)}>Tap to begin <ArrowRight size={15} aria-hidden="true" /></p>
        </div>
      );

    case "messages":
      return (
        <div className="recap-stack">
          <Kicker>Together you sent</Kicker>
          <p className="recap-mega recap-rise" style={rise(1)}><CountUp value={slide.messages} active={active} /></p>
          <h2 className="recap-title recap-rise" style={rise(2)}>messages</h2>
          <p className="recap-line recap-rise" style={rise(3)}>from {fullNumber(slide.members)} {slide.members === 1 ? "person" : "people"} across {fullNumber(slide.activeDays)} active {slide.activeDays === 1 ? "day" : "days"}.</p>
          {slide.growth !== null && slide.previousLabel && (
            <p className="recap-chip recap-rise" style={rise(5)}>
              {slide.growth >= 0 ? "▲" : "▼"} {Math.abs(Math.round(slide.growth * 100))}% {slide.growth >= 0 ? "more" : "fewer"} than {slide.previousLabel}
            </p>
          )}
        </div>
      );

    case "months":
      return (
        <div className="recap-stack">
          <Kicker>{slide.personal ? "Your busiest month was" : "The busiest month was"}</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>{slide.peak.label}</h2>
          <p className="recap-line recap-rise" style={rise(2)}>{fullNumber(slide.peak.messages)} {slide.personal ? "messages from you" : "messages"}, more than any other month.</p>
          <Bars className="recap-chart-months" values={slide.months.map((row) => row.messages)} highlight={argmax(slide.months.map((row) => row.messages))} labels={slide.months.length <= 12 ? slide.months.map((row) => row.label.slice(0, 1)) : undefined} />
        </div>
      );

    case "busiest-day":
      return (
        <div className="recap-stack">
          <Kicker>{slide.personal ? "Your biggest day" : "One day stood out"}</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>{slide.label}</h2>
          <p className="recap-mega recap-rise" style={rise(2)}><CountUp value={slide.messages} active={active} /></p>
          <p className="recap-line recap-rise" style={rise(3)}>{slide.personal ? "messages from you in a single day." : "messages in a single day."}</p>
          {slide.timesAverage && <p className="recap-chip recap-rise" style={rise(5)}>{slide.timesAverage}× {slide.personal ? "your" : "a"} normal day</p>}
        </div>
      );

    case "rhythm":
      return (
        <div className="recap-stack">
          <Kicker>{slide.personal ? "You come alive around" : "The chat comes alive around"}</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>{slide.peakHour}</h2>
          <Bars className="recap-chart-hours" values={slide.hours} highlight={argmax(slide.hours)} labels={HOUR_LABELS} />
          <p className="recap-line recap-rise" style={rise(4)}><strong>{slide.topWeekday}s</strong> were {slide.personal ? "your" : "the"} loudest day of the week.</p>
          <Bars className="recap-chart-weekdays" values={slide.weekdays.map((row) => row.messages)} highlight={argmax(slide.weekdays.map((row) => row.messages))} labels={slide.weekdays.map((row) => row.label)} />
          {slide.chip && <p className="recap-chip recap-rise" style={rise(6)}>{slide.chip}</p>}
        </div>
      );

    case "streak":
      return (
        <div className="recap-center">
          <Kicker>{slide.personal ? "You showed up every day for" : "The chat never went quiet for"}</Kicker>
          <p className="recap-mega recap-rise" style={rise(1)}><CountUp value={slide.days} active={active} /></p>
          <h2 className="recap-title recap-rise" style={rise(2)}>days in a row</h2>
          <p className="recap-chip recap-rise" style={rise(4)}>{slide.range}</p>
        </div>
      );

    case "owls":
      return (
        <div className="recap-stack">
          <Kicker>Some of you keep odd hours</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>Night owls &amp; early birds</h2>
          <div className="recap-awards">
            {slide.nightOwl && <Award icon="🦉" label="Night owl" member={slide.nightOwl.member} detail={slide.nightOwl.detail} step={3} />}
            {slide.earlyBird && <Award icon="🌅" label="Early bird" member={slide.earlyBird.member} detail={slide.earlyBird.detail} step={5} />}
          </div>
        </div>
      );

    case "mvps":
      return (
        <div className="recap-stack">
          <Kicker>Keeping the chat alive</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>Your MVPs</h2>
          <ol className="recap-podium">
            {slide.podium.map((row, index) => (
              <li key={row.member.id} className={`recap-rise place-${index + 1}`} style={rise(5 - index * 1.5)}>
                <Avatar name={row.member.name} initials={row.member.initials} color={row.member.color} src={row.member.avatarUrl} size={index === 0 ? "lg" : "md"} />
                <strong>{row.member.name}</strong>
                <small>{fullNumber(row.messages)} msgs</small>
                <span className="recap-podium-block">{index + 1}</span>
              </li>
            ))}
          </ol>
          {slide.mostLoved && <Award icon="💘" label="Most loved" member={slide.mostLoved.member} detail={slide.mostLoved.detail} step={7} />}
        </div>
      );

    case "top-message":
      return (
        <div className="recap-stack">
          <Kicker>{slide.personal ? "Your most-liked message" : "The most-liked message"}</Kicker>
          <div className="recap-bubble recap-rise" style={rise(2)}>
            <div className="recap-bubble-head">
              <Avatar name={slide.member.name} initials={slide.member.initials} color={slide.member.color} src={slide.member.avatarUrl} size="sm" />
              <span><strong>{slide.member.name}</strong><small>{slide.date}</small></span>
            </div>
            <div className="recap-bubble-lines" aria-hidden="true"><i /><i /><i /></div>
            <span className="recap-bubble-likes"><Heart size={15} fill="currentColor" aria-hidden="true" />{fullNumber(slide.likes)}</span>
          </div>
          <p className="recap-line recap-rise" style={rise(4)}>{slide.hint}</p>
          {slide.runnersUp.length > 0 && (
            <p className="recap-small recap-rise" style={rise(6)}>
              Runners-up: {slide.runnersUp.map((row) => `${row.member.name} (${row.likes})`).join(", ")}
            </p>
          )}
        </div>
      );

    case "reactions": {
      // Plain likes first, then the go-to emoji reaction. Likes are left out of the emoji bars.
      const hasLikes = slide.likes > 0;
      const offset = hasLikes ? 3 : 0;
      return (
        <div className="recap-stack">
          {hasLikes && (
            <div className="recap-likes">
              <Kicker>{slide.personal ? "Likes on your messages" : "Likes"}</Kicker>
              <p className="recap-likes-count recap-rise" style={rise(1)}>
                <Heart className="recap-likes-heart" fill="currentColor" aria-hidden="true" />
                <CountUp value={slide.likes} active={active} />
              </p>
            </div>
          )}
          {slide.reactions.length > 0 && (
            <>
              <Kicker step={offset}>{slide.personal ? "People react to you with" : "Your go-to reaction"}</Kicker>
              <p className={`recap-emoji${hasLikes ? " is-compact" : ""} recap-rise`} style={rise(offset + 1)}>{slide.reactions[0].label}</p>
              <ul className="recap-meters">
                {slide.reactions.map((row, index) => (
                  <li key={row.label} className="recap-rise" style={rise(offset + 3 + index)}>
                    <span>{row.label}</span>
                    <span className="recap-meter"><i style={{ "--w": `${Math.max(4, row.share * 100)}%` } as CSSProperties} /></span>
                    <small>{compactNumber(row.count)}</small>
                  </li>
                ))}
              </ul>
              <p className="recap-small recap-rise" style={rise(offset + 9)}>{fullNumber(slide.total)} emoji {slide.total === 1 ? "reaction" : "reactions"} {slide.personal ? "on your messages" : "in all"}.</p>
            </>
          )}
        </div>
      );
    }

    case "media":
      return (
        <div className="recap-stack">
          <Kicker>{slide.personal ? "You shared" : "Worth a thousand words"}</Kicker>
          <div className="recap-duo-numbers">
            <p className="recap-rise" style={rise(1)}><strong><CountUp value={slide.photos} active={active} /></strong><span>photos</span></p>
            <p className="recap-rise" style={rise(2)}><strong><CountUp value={slide.videos} active={active} /></strong><span>videos</span></p>
          </div>
          {slide.photographer && <Award icon="📸" label="Chief photographer" member={slide.photographer.member} detail={slide.photographer.detail} step={4} />}
        </div>
      );

    case "words":
      return (
        <div className="recap-stack">
          <Kicker>You typed</Kicker>
          <p className="recap-mega recap-rise" style={rise(1)}><CountUp value={slide.words} active={active} /></p>
          <h2 className="recap-title recap-rise" style={rise(2)}>words</h2>
          <p className="recap-line recap-rise" style={rise(3)}>{slide.comparison}</p>
          {slide.perMessage && <p className="recap-chip recap-rise" style={rise(5)}>{slide.perMessage}</p>}
          {slide.wordsmith && <Award icon="✍️" label="Wordsmith" member={slide.wordsmith.member} detail={slide.wordsmith.detail} step={5} />}
        </div>
      );

    case "fans":
      return (
        <div className="recap-stack">
          <Kicker>Behind every great poster</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>Biggest fans</h2>
          {slide.biggestFan && (
            <div className="recap-pair recap-rise" style={rise(3)}>
              <div className="recap-pair-avatars">
                <Avatar name={slide.biggestFan.fan.name} initials={slide.biggestFan.fan.initials} color={slide.biggestFan.fan.color} src={slide.biggestFan.fan.avatarUrl} size="lg" />
                <Heart className="recap-pair-heart" size={26} fill="currentColor" aria-hidden="true" />
                <Avatar name={slide.biggestFan.idol.name} initials={slide.biggestFan.idol.initials} color={slide.biggestFan.idol.color} src={slide.biggestFan.idol.avatarUrl} size="lg" />
              </div>
              <p><strong>{slide.biggestFan.fan.name}</strong> liked <strong>{fullNumber(slide.biggestFan.likes)}</strong> of {slide.biggestFan.idol.name}&apos;s messages.</p>
            </div>
          )}
          {slide.bestDuo && (
            <p className="recap-chip recap-rise" style={rise(6)}>
              Best duo: {slide.bestDuo.a.name} &amp; {slide.bestDuo.b.name}, {fullNumber(slide.bestDuo.likes)} likes traded
            </p>
          )}
        </div>
      );

    case "conversation":
      return (
        <div className="recap-stack">
          <Kicker>Everyone wanted a word with</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>The center of attention</h2>
          <div className="recap-awards">
            {slide.mostMentioned && <Award icon="📣" label="Most mentioned" member={slide.mostMentioned.member} detail={slide.mostMentioned.detail} step={3} />}
            {slide.mostRepliedTo && <Award icon="💬" label="Most replied to" member={slide.mostRepliedTo.member} detail={slide.mostRepliedTo.detail} step={5} />}
          </div>
        </div>
      );

    case "eras":
      return (
        <div className="recap-stack">
          <Kicker>The group went by</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>{slide.eras.length === 1 ? "A new name" : `${slide.eras.length} names`}</h2>
          <ol className="recap-eras">
            {slide.eras.slice(-5).map((era, index, list) => (
              <li key={`${era.date}-${era.name}`} className={index === list.length - 1 ? "recap-rise is-current" : "recap-rise"} style={rise(3 + index)}>
                <strong>{era.name}</strong>
                <small>{era.date}{era.actor ? ` · named by ${era.actor}` : ""}</small>
              </li>
            ))}
          </ol>
        </div>
      );

    case "unlock":
      return (
        <div className="recap-center">
          <Kicker>There&apos;s more</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>Unlock the rest of your Recap</h2>
          <p className="recap-line recap-rise" style={rise(2)}>Import the latest GroupMe export to add photos, word counts, biggest fans and who gets mentioned most. Message text still never leaves your browser.</p>
          <Link className="recap-button recap-rise" style={rise(4)} href={adminHref}>Import again <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      );

    case "outro":
      return (
        <div className="recap-stack">
          <Kicker>{slide.title}.</Kicker>
          <div className="recap-summary recap-rise" style={rise(1)}>
            <div className="recap-summary-head">
              <span>{slide.groupName}</span>
              <strong>{slide.personal && slide.featured ? `${slide.featured.member.name}'s ${slide.periodLabel}` : `${slide.periodLabel} Recap`}</strong>
            </div>
            <dl>
              {slide.stats.map((stat) => (
                <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>
              ))}
            </dl>
            {slide.featured && (
              <div className="recap-summary-mvp">
                <Avatar name={slide.featured.member.name} initials={slide.featured.member.initials} color={slide.featured.member.color} src={slide.featured.member.avatarUrl} size="sm" />
                <span>{slide.featured.label} <strong>{slide.featured.member.name}</strong></span>
              </div>
            )}
          </div>
          <div className="recap-rise recap-actions" style={rise(3)}>
            {/* A personal Recap link opens each person's own Recap, so sharing it invites them to see theirs. */}
            <ShareButton title={slide.personal ? `See your ${slide.periodLabel} Recap in ${slide.groupName}` : `${slide.groupName}: ${slide.periodLabel} Recap`} label={slide.personal ? "Invite the group to see theirs" : "Share with the group"} />
          </div>
        </div>
      );

    case "you-messages":
      return (
        <div className="recap-stack">
          <Kicker>You sent</Kicker>
          <p className="recap-mega recap-rise" style={rise(1)}><CountUp value={slide.messages} active={active} /></p>
          <h2 className="recap-title recap-rise" style={rise(2)}>messages</h2>
          <p className="recap-line recap-rise" style={rise(3)}>
            That&apos;s {slide.share >= 0.01 ? `${Math.round(slide.share * 100)}%` : "under 1%"} of the chat, across {fullNumber(slide.activeDays)} active {slide.activeDays === 1 ? "day" : "days"}.
          </p>
          {slide.rank && (
            <p className="recap-chip recap-rise" style={rise(5)}>
              {slide.rank.position === 1 ? `#1 of ${slide.rank.of}. Nobody posted more.` : `#${slide.rank.position} of ${slide.rank.of} in the chat`}
            </p>
          )}
          {slide.growth !== null && slide.previousLabel && (
            <p className="recap-small recap-rise" style={rise(6)}>
              {slide.growth >= 0 ? "▲" : "▼"} {Math.abs(Math.round(slide.growth * 100))}% {slide.growth >= 0 ? "more" : "fewer"} than you sent in {slide.previousLabel}
            </p>
          )}
        </div>
      );

    case "you-fans":
      return (
        <div className="recap-stack">
          <Kicker>Your people</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>{slide.biggestFan ? "Your biggest fan" : "Your favorite"}</h2>
          <div className="recap-awards">
            {slide.biggestFan && <Award icon="💘" label="Likes you most" member={slide.biggestFan.member} detail={`Liked ${fullNumber(slide.biggestFan.count)} of your messages`} step={3} />}
            {slide.favorite && <Award icon="⭐" label="You like most" member={slide.favorite.member} detail={`You liked ${fullNumber(slide.favorite.count)} of their messages`} step={5} />}
          </div>
          {slide.biggestFan && slide.favorite && slide.biggestFan.member.id === slide.favorite.member.id ? (
            <p className="recap-chip recap-rise" style={rise(7)}>It&apos;s mutual.</p>
          ) : (
            <p className="recap-small recap-rise" style={rise(7)}>You gave {fullNumber(slide.given)} likes and got {fullNumber(slide.received)}.</p>
          )}
        </div>
      );

    case "you-conversation":
      return (
        <div className="recap-stack">
          <Kicker>Everyone wanted a word with you</Kicker>
          <div className="recap-duo-numbers">
            <p className="recap-rise" style={rise(1)}><strong><CountUp value={slide.mentions} active={active} /></strong><span>@mentions</span></p>
            <p className="recap-rise" style={rise(2)}><strong><CountUp value={slide.replies} active={active} /></strong><span>replies to you</span></p>
          </div>
          {slide.replyPartner && <Award icon="💬" label="Your go-to conversation" member={slide.replyPartner.member} detail={slide.replyPartner.detail} step={4} />}
        </div>
      );

    case "you-awards":
      return (
        <div className="recap-stack">
          <Kicker>And the award goes to</Kicker>
          <h2 className="recap-big recap-rise" style={rise(1)}>{slide.awards.length === 1 ? "You won an award" : `You won ${slide.awards.length} awards`}</h2>
          <div className="recap-awards">
            {slide.awards.slice(0, 4).map((award, index) => (
              <Award key={award.label} icon={award.icon} label={award.label} member={slide.member} detail={award.detail} step={3 + index * 1.5} />
            ))}
          </div>
          {slide.awards.length > 4 && <p className="recap-small recap-rise" style={rise(10)}>Plus {slide.awards.slice(4).map((award) => award.label.toLowerCase()).join(", ")}.</p>}
        </div>
      );
  }
}
