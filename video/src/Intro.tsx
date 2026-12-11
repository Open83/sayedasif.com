import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig, delayRender, continueRender } from 'remotion';
import timings from './timings.generated.json';
import site from '../../scripts/site-config.json';

// Colours are the site's dark theme tokens (assets/css/site.css); the page colour is the theme colour #0E1513.
const C = {
	page: '#0E1513', surface: '#141D1A', raised: '#1A2521', soft: '#173029', heading: '#EEF3F0', text: '#C9D4CF', muted: '#A3B3AD',
	brand: '#4FC7B4', link: '#6FD3C3', border: '#2A3833', warn: '#E6B04F', onBrand: '#0E1513',
};
const SERIF = "'Source Serif 4', Georgia, serif";
const SANS = "'IBM Plex Sans', system-ui, sans-serif";
const MONO = "'IBM Plex Mono', ui-monospace, monospace";

export const FPS = 30;
export type Mode = 'A' | 'B';

// Version A: storyboard lengths in seconds. Version B: the length of each scene's narration audio.
export const A_SECONDS = [8, 17, 35, 20, 15, 15];
export const sceneSeconds = (mode: Mode) => (mode === 'A' ? A_SECONDS : timings.scenes.map((s) => s.duration));
export const totalFrames = (mode: Mode) => sceneSeconds(mode).reduce((n, s) => n + Math.round(s * FPS), 0);

// Captions for Version A: the sentences of each scene, spread evenly over the scene. Version B uses the audio timings.
const A_CAPTIONS: string[][] = [
	[],
	['In QA since December 2024, on payment, CRM and logistics platforms', 'Public test projects: code, tests and results anyone can inspect'],
	['Tests follow an order from creation to its final state', '34 of the 37 tests run in CI, and they pass'],
	['DEF-002: valid webhooks were rejected', 'The body parser ran before the signature check', 'Root cause found, fixed, and covered by regression tests'],
	['Scope agreed first. Tests built in Playwright. Run in CI.', 'Proof the tests can fail. A results report.'],
	[],
];

const useFonts = () => {
	const [handle] = useState(() => delayRender('fonts'));
	useEffect(() => {
		const faces = [
			new FontFace('Source Serif 4', `url(${staticFile('fonts/source-serif-4-latin-wght.woff2')})`, { weight: '200 900' }),
			new FontFace('IBM Plex Sans', `url(${staticFile('fonts/ibm-plex-sans-latin-wght.woff2')})`, { weight: '100 700' }),
			new FontFace('IBM Plex Mono', `url(${staticFile('fonts/ibm-plex-mono-latin-500.woff2')})`, { weight: '500' }),
		];
		Promise.all(faces.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); continueRender(handle); });
	}, [handle]);
};

const ease = Easing.bezier(0.2, 0.7, 0.2, 1);
// 0 -> 1 between two fractions of the scene.
const useProgress = (from: number, to: number) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	return interpolate(frame / durationInFrames, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
};
const Reveal: React.FC<{ from: number; to?: number; dy?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ from, to, dy = 28, children, style }) => {
	const p = useProgress(from, to ?? from + 0.06);
	return <div style={{ opacity: p, transform: `translateY(${(1 - p) * dy}px)`, ...style }}>{children}</div>;
};

const Monogram: React.FC<{ size: number }> = ({ size }) => (
	<div style={{ width: size, height: size, borderRadius: size * 0.22, background: C.brand, color: C.onBrand, display: 'grid', placeItems: 'center', fontFamily: SERIF, fontWeight: 700, fontSize: size * 0.46, letterSpacing: '-0.02em' }}>SA</div>
);

const Frame: React.FC<{ src: string; width: number; startFrom?: number; label?: string }> = ({ src, width, startFrom = 0, label }) => (
	<div style={{ width, borderRadius: 14, overflow: 'hidden', border: `2px solid ${C.border}`, background: C.surface, boxShadow: '0 24px 60px rgba(0,0,0,.45)' }}>
		<div style={{ height: 34, background: C.raised, display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', fontFamily: MONO, fontSize: 18, color: C.muted }}>
			<span style={{ width: 11, height: 11, borderRadius: 6, background: C.border }} /><span style={{ width: 11, height: 11, borderRadius: 6, background: C.border }} /><span style={{ width: 11, height: 11, borderRadius: 6, background: C.border }} />
			<span style={{ marginLeft: 12 }}>{label}</span>
		</div>
		<OffthreadVideo src={staticFile(src)} startFrom={startFrom} muted style={{ width, height: (width * 9) / 16, objectFit: 'cover', display: 'block' }} />
	</div>
);

const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<div style={{ fontFamily: MONO, fontSize: 30, color: C.link, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{children}</div>
);

// ------------------------------------------------------------------ scenes
const Title: React.FC = () => (
	<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 36 }}>
		<Reveal from={0.02} to={0.16}><Monogram size={170} /></Reveal>
		<Reveal from={0.12} to={0.3}><div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 112, color: C.heading, letterSpacing: '-0.02em', lineHeight: 1.05 }}>Sayed Asif,<br />Software QA Engineer</div></Reveal>
		<Reveal from={0.28} to={0.46}><div style={{ fontFamily: SANS, fontSize: 52, color: C.link, fontWeight: 500 }}>API, payment &amp; end-to-end testing · Playwright</div></Reveal>
	</AbsoluteFill>
);

const Background: React.FC = () => (
	<AbsoluteFill style={{ padding: '120px 140px 300px', justifyContent: 'center', gap: 40 }}>
		<Reveal from={0.02}><Kicker>Background</Kicker></Reveal>
		<Reveal from={0.06}><div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 170, lineHeight: 1, color: C.heading }}>Since Dec 2024 <span style={{ fontSize: 80, color: C.text, fontWeight: 400 }}>in QA</span></div></Reveal>
		<div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
			{['Payment platforms', 'CRM platforms', 'Logistics platforms'].map((t, i) => (
				<Reveal key={t} from={0.22 + i * 0.1}><div style={{ fontFamily: SANS, fontSize: 52, fontWeight: 600, color: C.onBrand, background: C.brand, padding: '16px 34px', borderRadius: 14 }}>{t}</div></Reveal>
			))}
		</div>
		<Reveal from={0.6}><div style={{ fontFamily: SANS, fontSize: 52, color: C.text, maxWidth: 1500, lineHeight: 1.3 }}>Plus public test projects: code, tests and results anyone can inspect.</div></Reveal>
	</AbsoluteFill>
);

const FLOW = ['Order', 'Verify signature', 'Webhook', 'HMAC check', 'Order state'];
const Razorpay: React.FC = () => {
	const frame = useCurrentFrame();
	const { durationInFrames: d } = useVideoConfig();
	const showCase = frame >= d * 0.42 && frame < d * 0.7;
	const showReport = frame >= d * 0.7;
	const footP = useProgress(0.4, 0.46);
	return (
		<AbsoluteFill style={{ padding: '70px 120px 0' }}>
			<Reveal from={0.01}><Kicker>Razorpay Payment Gateway QA · Test Mode</Kicker></Reveal>
			<div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 34 }}>
				{FLOW.map((t, i) => (
					<React.Fragment key={t}>
						<Reveal from={0.06 + i * 0.065} dy={18}>
							<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 40, color: C.heading, background: C.soft, border: `2px solid ${C.brand}`, padding: '18px 26px', borderRadius: 14, whiteSpace: 'nowrap' }}>{t}</div>
						</Reveal>
						{i < FLOW.length - 1 && <Reveal from={0.085 + i * 0.065} dy={0}><div style={{ color: C.brand, fontSize: 44, fontFamily: MONO }}>→</div></Reveal>}
					</React.Fragment>
				))}
			</div>
			<div style={{ display: 'flex', justifyContent: 'center', marginTop: 44, opacity: footP, transform: `translateY(${(1 - footP) * 30}px)` }}>
				{showCase && <Frame src="footage/razorpay-case-study.mp4" width={1040} label="sayedasif.com · Razorpay case study" />}
				{showReport && <Frame src="footage/playwright-report.mp4" width={1040} startFrom={20} label="Playwright HTML report · 34 passed" />}
			</div>
		</AbsoluteFill>
	);
};

const Bug: React.FC = () => (
	<AbsoluteFill style={{ padding: '60px 110px 0', flexDirection: 'row', gap: 60 }}>
		<div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 10 }}>
			<Reveal from={0.02}><div style={{ display: 'inline-block', fontFamily: MONO, fontSize: 54, color: C.page, background: C.warn, padding: '8px 26px', borderRadius: 12 }}>DEF-002</div></Reveal>
			<Reveal from={0.1}><div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 76, lineHeight: 1.08, color: C.heading }}>Valid webhooks were rejected.</div></Reveal>
			<Reveal from={0.3}><div style={{ fontFamily: SANS, fontSize: 44, lineHeight: 1.25, color: C.text }}><b style={{ color: C.link }}>Cause:</b> the body parser ran before the signature check.</div></Reveal>
			<Reveal from={0.55}><div style={{ fontFamily: SANS, fontSize: 44, lineHeight: 1.25, color: C.text }}><b style={{ color: C.link }}>Result:</b> root cause found, fixed, and covered by regression tests.</div></Reveal>
			<Reveal from={0.75}><div style={{ fontFamily: SANS, fontSize: 34, lineHeight: 1.25, color: C.muted }}>The defect was in the demo app built as the test target.</div></Reveal>
		</div>
		<Reveal from={0.12} dy={40} style={{ paddingTop: 30 }}><Frame src="footage/evidence-defect-and-matrix.mp4" width={900} startFrom={90} label="sayedasif.com/evidence · defect report" /></Reveal>
	</AbsoluteFill>
);

const STEPS = ['Scope agreed first', 'Playwright tests', 'CI', 'Proof the tests can fail', 'Results report'];
const Method: React.FC = () => (
	<AbsoluteFill style={{ padding: '110px 110px 300px', justifyContent: 'center', gap: 56 }}>
		<Reveal from={0.02}><Kicker>How the work goes</Kicker></Reveal>
		<div style={{ display: 'flex', alignItems: 'stretch', gap: 18 }}>
			{STEPS.map((t, i) => (
				<React.Fragment key={t}>
					<Reveal from={0.1 + i * 0.14} style={{ flex: 1 }}>
						<div style={{ height: 330, background: C.surface, border: `2px solid ${C.border}`, borderTop: `8px solid ${C.brand}`, borderRadius: 14, padding: 28, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
							<div style={{ fontFamily: MONO, fontSize: 40, color: C.link }}>{String(i + 1).padStart(2, '0')}</div>
							<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 46, lineHeight: 1.15, color: C.heading }}>{t}</div>
						</div>
					</Reveal>
					{i < STEPS.length - 1 && <div style={{ alignSelf: 'center', color: C.brand, fontSize: 40, fontFamily: MONO }}>→</div>}
				</React.Fragment>
			))}
		</div>
	</AbsoluteFill>
);

const Cta: React.FC = () => (
	<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 34, paddingBottom: 60 }}>
		<Reveal from={0.02}><Monogram size={120} /></Reveal>
		<Reveal from={0.1}><div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 104, color: C.heading, lineHeight: 1.05, letterSpacing: '-0.02em' }}>{site.bookingLabel}</div></Reveal>
		<Reveal from={0.3}><div style={{ fontFamily: MONO, fontSize: 56, color: C.page, background: C.brand, padding: '20px 44px', borderRadius: 16 }}>{site.bookingUrl.replace('https://', '')}</div></Reveal>
		<Reveal from={0.5}><div style={{ fontFamily: SANS, fontSize: 60, color: C.link, fontWeight: 500 }}>sayedasif.com</div></Reveal>
	</AbsoluteFill>
);

const SCENES = [Title, Background, Razorpay, Bug, Method, Cta];

// ------------------------------------------------------------------ captions
const CaptionBar: React.FC<{ lines: { text: string; start: number; end: number }[] }> = ({ lines }) => {
	const t = useCurrentFrame() / FPS;
	const cur = lines.find((l) => t >= l.start && t < l.end + 0.05);
	if (!cur) return null;
	const fade = interpolate(t, [cur.start, cur.start + 0.2, cur.end - 0.1, cur.end], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	return (
		<AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 70 }}>
			<div style={{ opacity: fade, maxWidth: 1640, background: 'rgba(10,16,14,.92)', border: `2px solid ${C.border}`, borderRadius: 18, padding: '22px 44px', fontFamily: SANS, fontWeight: 500, fontSize: 56, lineHeight: 1.25, color: C.heading, textAlign: 'center' }}>{cur.text}</div>
		</AbsoluteFill>
	);
};

const captionLines = (mode: Mode, i: number, seconds: number) => {
	if (mode === 'B') return timings.scenes[i].sentences.map((s) => ({ text: s.caption, start: s.start, end: s.end }));
	const L = A_CAPTIONS[i];
	const slot = (seconds - 1) / Math.max(L.length, 1);
	return L.map((text, k) => ({ text, start: 0.6 + k * slot + 0.2, end: 0.6 + (k + 1) * slot }));
};

// ------------------------------------------------------------------ whole video
export const Intro: React.FC<{ mode: Mode }> = ({ mode }) => {
	useFonts();
	const secs = sceneSeconds(mode);
	let from = 0;
	return (
		<AbsoluteFill style={{ background: C.page, backgroundImage: `radial-gradient(circle at 85% 8%, ${C.soft} 0%, transparent 45%)`, fontFamily: SANS }}>
			{SCENES.map((Scene, i) => {
				const dur = Math.round(secs[i] * FPS);
				const start = from;
				from += dur;
				const lines = captionLines(mode, i, secs[i]);
				return (
					<Sequence key={i} from={start} durationInFrames={dur}>
						<FadeEdges><Scene /></FadeEdges>
						{lines.length > 0 && (mode === 'B' || i !== 5) && <CaptionBar lines={lines} />}
						{mode === 'B' && <Audio src={staticFile(timings.scenes[i].file)} />}
					</Sequence>
				);
			})}
		</AbsoluteFill>
	);
};

const FadeEdges: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const frame = useCurrentFrame();
	const { durationInFrames: d } = useVideoConfig();
	const o = interpolate(frame, [0, 8, d - 8, d], [0, 1, 1, 0]);
	return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

export const Poster: React.FC = () => {
	useFonts();
	return (
		<AbsoluteFill style={{ background: C.page, backgroundImage: `radial-gradient(circle at 85% 8%, ${C.soft} 0%, transparent 45%)` }}>
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 36 }}>
				<Monogram size={170} />
				<div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 112, color: C.heading, letterSpacing: '-0.02em', lineHeight: 1.05 }}>Sayed Asif,<br />Software QA Engineer</div>
				<div style={{ fontFamily: SANS, fontSize: 52, color: C.link, fontWeight: 500 }}>API, payment &amp; end-to-end testing · Playwright</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
