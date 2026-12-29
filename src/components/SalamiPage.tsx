import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Volume2, VolumeX, Copy, Check, Gift, Sparkles, Send,
  ArrowLeft, Lock, Download, Share2, AlertCircle, X, HelpCircle
} from 'lucide-react';
import { SalamiAdminModal } from './SalamiAdminModal';
import { WhatsAppButton } from './WhatsAppButton';
import {
  addSalamiRecord, sendSalamiToGoogleSheet, getSalamiSettings
} from '../utils/salamiStorage';
import {
  generateSalamiCardCanvas, downloadSalamiCard, shareSalamiCard
} from '../utils/salamiCardGenerator';

interface WheelItem {
  label: string;
  sub: string;
  color: string;
  winner: boolean;
}

export function SalamiPage() {
  const [portalMode, setPortalMode] = useState<'main' | 'send' | 'receive'>('main');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [showCopyToast, setShowCopyToast] = useState(false);
  const [showImagePopup, setShowImagePopup] = useState(false);

  // Audio refs
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pointerRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<SVGSVGElement | null>(null);
  const currentRotationRef = useRef(0);
  const spinQueueRef = useRef<number[]>([]);
  const spinBoxRef = useRef<HTMLDivElement | null>(null);

  // Spin Wheel State
  const [spinCount, setSpinCount] = useState(0);
  const MAX_SPINS = 3;
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonAmount, setWonAmount] = useState<string>('');
  const [nearMissNote, setNearMissNote] = useState<string>('');
  const [hasWon, setHasWon] = useState(false);

  // Form States - Send Salami
  const [sendName, setSendName] = useState('');
  const [sendMessage, setSendMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Form States - Receive Salami
  const [receiveName, setReceiveName] = useState('');
  const [receivePhone, setReceivePhone] = useState('');
  const [receiveMessage, setReceiveMessage] = useState('');
  const [isClaiming, setIsClaiming] = useState(false);

  // Card modal after winning & claiming
  const [cardDataUrl, setCardDataUrl] = useState<string | null>(null);
  const [showSuccessCardModal, setShowSuccessCardModal] = useState(false);

  // Salami wheel segments (tempting big numbers are winner: false, funny small items are winner: true)
  const spinWheelData: WheelItem[] = [
    { label: '১০০০', sub: 'টাকা', color: '#f38181', winner: false },
    { label: '১.২', sub: 'টাকা', color: '#a8e6cf', winner: true },
    { label: '৫০০', sub: 'টাকা', color: '#4ecdc4', winner: false },
    { label: '১', sub: 'টাকা', color: '#ffe66d', winner: true },
    { label: '৩০০', sub: 'টাকা', color: '#ff6b6b', winner: false },
    { label: 'দোয়া রইল', sub: '🤲', color: '#fcbad3', winner: true },
    { label: '২০০', sub: 'টাকা', color: '#95e1d3', winner: false },
    { label: '১.৫', sub: 'টাকা', color: '#b5ead7', winner: true },
    { label: '১০০', sub: 'টাকা', color: '#aa96da', winner: false },
    { label: '১ কাপ চা', sub: '☕', color: '#ffeaa7', winner: true },
    { label: '৫০', sub: 'টাকা', color: '#c7ceea', winner: false },
    { label: '২', sub: 'টাকা', color: '#ffd3b6', winner: true },
    { label: '২০', sub: 'টাকা', color: '#f78fb3', winner: false },
    { label: '১.৯৯', sub: 'টাকা', color: '#e8f0fe', winner: true },
    { label: '১০', sub: 'টাকা', color: '#f8c291', winner: false },
    { label: '১.৮', sub: 'টাকা', color: '#dff9fb', winner: true },
  ];

  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  // Play realistic ticking click sound using a reused Web Audio API context
  const playTickSound = () => {
    if (isAudioMuted) return;
    try {
      const audioCtx = getAudioContext();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, audioCtx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.008, audioCtx.currentTime + 0.035);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.045);
    } catch {}
  };

  // Play fanfare win chime
  const playWinSound = () => {
    if (isAudioMuted) return;
    try {
      const audioCtx = getAudioContext();
      if (!audioCtx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C, E, G, High C
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.12);
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + idx * 0.12);
        osc.stop(audioCtx.currentTime + idx * 0.12 + 0.38);
      });
    } catch {}
  };

  // Background Eid audio
  useEffect(() => {
    bgAudioRef.current = new Audio('https://res.cloudinary.com/drvyjj7td/video/upload/v1779167887/eids_uyrojb.mp3');
    bgAudioRef.current.loop = true;
    bgAudioRef.current.volume = 0.45;

    // Trigger celebratory confetti fireworks on initial page load
    celebrate();

    // Browser audio policy: start audio on first interaction
    const handleFirstInteraction = () => {
      startMusic();
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
    };

    window.addEventListener('click', handleFirstInteraction);
    window.addEventListener('touchstart', handleFirstInteraction);

    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
      if (bgAudioRef.current) {
        bgAudioRef.current.pause();
        bgAudioRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Gently auto-scroll to the spin wheel when entering "সালামি নিন" mode
  useEffect(() => {
    if (portalMode !== 'receive') return;
    const timer = window.setTimeout(() => {
      spinBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [portalMode]);

  const startMusic = () => {
    if (bgAudioRef.current && bgAudioRef.current.paused && !isAudioMuted) {
      bgAudioRef.current.play().catch(() => {});
    }
  };

  const toggleMusic = () => {
    if (!bgAudioRef.current) return;
    if (bgAudioRef.current.paused) {
      bgAudioRef.current.play().catch(() => {});
      setIsAudioMuted(false);
    } else {
      bgAudioRef.current.pause();
      setIsAudioMuted(true);
    }
  };

  // Continuous celebratory fireworks / streamers (like the original code)
  const celebrate = () => {
    const duration = 4500;
    const end = Date.now() + duration;
    (function frame() {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.75 },
        colors: ['#c5a059', '#d12053', '#ffeaa7', '#4ecdc4'],
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.75 },
        colors: ['#c5a059', '#d12053', '#ffeaa7', '#4ecdc4'],
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  };

  // Copy phone number
  const copyPhoneNumber = (num: string = '01762855347') => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(num);
    }
    setShowCopyToast(true);
    celebrate();
    setTimeout(() => setShowCopyToast(false), 2600);
  };

  // Spin Wheel Execution — varies across ১, ১.৫, ২, ১.৯৯, ১.২, ১.৮ টাকা right near a big-amount border
  const handleDoSpin = () => {
    if (isSpinning || spinCount >= MAX_SPINS) return;

    const nextSpinNumber = spinCount + 1;
    setIsSpinning(true);
    setNearMissNote('');
    setSpinCount(nextSpinNumber);

    // Shuffle all fun small winner slices (২ টাকা ও এর নিচে + দোয়া রইল + ১ কাপ চা) without repeats:
    // idx 1 = ১.২, idx 3 = ১, idx 5 = দোয়া রইল, idx 7 = ১.৫, idx 9 = ১ কাপ চা, idx 11 = ২, idx 13 = ১.৯৯, idx 15 = ১.৮
    if (spinQueueRef.current.length === 0) {
      const pool = spinWheelData
        .map((item, idx) => (item.winner ? idx : -1))
        .filter(idx => idx !== -1);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      spinQueueRef.current = pool;
    }
    const targetIdx = spinQueueRef.current.shift()!;
    const totalSegments = spinWheelData.length;
    const segAngle = 360 / totalSegments; // 22.5°

    // Pick the corner closest to the bigger-amount neighbor (with a small random chance of either edge)
    const prevIdx = (targetIdx - 1 + totalSegments) % totalSegments;
    const nextIdx = (targetIdx + 1) % totalSegments;
    const prevVal = parseFloat(spinWheelData[prevIdx].label.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))) || 0;
    const nextVal = parseFloat(spinWheelData[nextIdx].label.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))) || 0;
    const nearStartEdge =
      Math.random() < 0.78 ? prevVal >= nextVal : prevVal < nextVal;

    // Stop 3.4°–4.8° inside the winning slice from the white border line:
    // clearly 100% INSIDE the winning color, yet right in the corner next to big money!
    const edgeOffset = 3.4 + Math.random() * 1.4;
    const sliceStartDeg = targetIdx * segAngle - 90;
    const sliceEndDeg = (targetIdx + 1) * segAngle - 90;
    const targetSvgAngle = nearStartEdge
      ? sliceStartDeg + edgeOffset
      : sliceEndDeg - edgeOffset;

    // Rotate clockwise so targetSvgAngle sits directly under the top pointer (-90°)
    const targetRotation = -90 - targetSvgAngle;
    const normalizedTarget = ((targetRotation % 360) + 360) % 360;
    const startRotation = currentRotationRef.current;
    const currentNorm = ((startRotation % 360) + 360) % 360;

    let delta = normalizedTarget - currentNorm;
    if (delta <= 0) delta += 360;

    // 7–8 full spins with smooth realistic deceleration
    const fullSpins = 360 * (6 + Math.floor(Math.random() * 2) + (nextSpinNumber === 3 ? 1 : 0));
    const totalDelta = fullSpins + delta;
    const finalRot = startRotation + totalDelta;

    const startTime = performance.now();
    const duration = 5600;
    let lastSegIdx = Math.floor(-startRotation / segAngle);
    let flickerTimeout: number | null = null;

    const easeOutReal = (t: number) => 1 - Math.pow(1 - t, 3.2);

    const animateSpin = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutReal(progress);
      const angle = startRotation + totalDelta * eased;

      if (wheelRef.current) {
        wheelRef.current.style.transform = `rotate(${angle}deg)`;
      }

      // Play tick and flick the pointer ONLY with rotate() (centering is on the parent wrapper)
      const currentSegIdx = Math.floor(-angle / segAngle);
      if (currentSegIdx !== lastSegIdx) {
        playTickSound();
        lastSegIdx = currentSegIdx;
        if (pointerRef.current) {
          pointerRef.current.style.transform = 'rotate(-14deg)';
          if (flickerTimeout) window.clearTimeout(flickerTimeout);
          flickerTimeout = window.setTimeout(() => {
            if (pointerRef.current) {
              pointerRef.current.style.transform = 'rotate(0deg)';
            }
          }, 55);
        }
      }

      if (progress < 1) {
        requestAnimationFrame(animateSpin);
      } else {
        if (flickerTimeout) window.clearTimeout(flickerTimeout);
        if (pointerRef.current) {
          pointerRef.current.style.transform = 'rotate(0deg)';
        }
        if (wheelRef.current) {
          wheelRef.current.style.transform = `rotate(${finalRot}deg)`;
        }
        currentRotationRef.current = finalRot;
        setIsSpinning(false);

        // Derive the won slice & nearest neighbor directly from finalRot so text ALWAYS matches pointer
        const angleUnderPointer = (((-90 - finalRot) % 360) + 360) % 360;
        const shifted = (angleUnderPointer + 90) % 360;
        const actualIdx = Math.floor(shifted / segAngle);
        const offsetFromStart = shifted - actualIdx * segAngle;
        const offsetFromEnd = segAngle - offsetFromStart;
        const neighborIdx =
          offsetFromStart <= offsetFromEnd
            ? (actualIdx - 1 + totalSegments) % totalSegments
            : (actualIdx + 1) % totalSegments;

        const wonItem = spinWheelData[actualIdx];
        const neighborItem = spinWheelData[neighborIdx];
        setWonAmount(`${wonItem.label} ${wonItem.sub}`);
        setNearMissNote(`ইশ! অল্পের জন্য ${neighborItem.label} টাকাটা উঠলো না! 😅`);
        setHasWon(true);
        playWinSound();
        celebrate();
      }
    };

    requestAnimationFrame(animateSpin);
  };

  // Submit Send Salami Form
  const handleSubmitSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendName.trim()) return;

    setIsSending(true);
    const payload = {
      type: 'পাঠানো' as const,
      name: sendName.trim(),
      phone: 'N/A',
      amount: 'সালামি পাঠানো',
      message: sendMessage.trim() || 'ঈদের শুভেচ্ছা!',
      status: 'pending' as const,
      timestamp: new Date().toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' }),
    };

    // Instant local save
    addSalamiRecord(payload);

    // Fire-and-forget Google Sheet in background (zero UI waiting!)
    const settings = getSalamiSettings();
    sendSalamiToGoogleSheet(settings.googleSheetWebhookUrl, payload).catch(() => {});

    setIsSending(false);
    celebrate();
    setShowImagePopup(true);
    setSendName('');
    setSendMessage('');
  };

  // Submit Receive Salami Form
  const handleSubmitReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveName.trim() || !receivePhone.trim()) return;

    setIsClaiming(true);
    const claimAmount = wonAmount || '১ টাকা';
    const payload = {
      type: 'নেওয়া' as const,
      name: receiveName.trim(),
      phone: receivePhone.trim(),
      amount: claimAmount,
      message: receiveMessage.trim() || 'সালামির আবেদন',
      status: 'pending' as const,
      timestamp: new Date().toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' }),
    };

    // Instant local save
    addSalamiRecord(payload);

    // Fire-and-forget Google Sheet in background (zero UI waiting!)
    const settings = getSalamiSettings();
    sendSalamiToGoogleSheet(settings.googleSheetWebhookUrl, payload).catch(() => {});

    // Generate sharable card
    generateSalamiCardCanvas({
      name: receiveName.trim(),
      amount: claimAmount,
      wish: receiveMessage.trim(),
      dateStr: new Date().toLocaleDateString('bn-BD'),
    }).then(cardUrl => {
      setCardDataUrl(cardUrl);
    });

    setIsClaiming(false);
    celebrate();
    setShowSuccessCardModal(true);
  };

  // Render SVG segments for the wheel
  const renderWheelSegments = () => {
    const total = spinWheelData.length;
    const segAngle = 360 / total;
    const R = 200;

    return spinWheelData.map((item, i) => {
      const startDeg = i * segAngle - 90;
      const endDeg = (i + 1) * segAngle - 90;
      const x1 = R + R * Math.cos((startDeg * Math.PI) / 180);
      const y1 = R + R * Math.sin((startDeg * Math.PI) / 180);
      const x2 = R + R * Math.cos((endDeg * Math.PI) / 180);
      const y2 = R + R * Math.sin((endDeg * Math.PI) / 180);

      const pathData = `M ${R} ${R} L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`;

      const midDeg = (startDeg + endDeg) / 2;
      const textR = 135;
      const tx = R + textR * Math.cos((midDeg * Math.PI) / 180);
      const ty = R + textR * Math.sin((midDeg * Math.PI) / 180);
      const rotateDeg = midDeg + 90;

      return (
        <g key={i}>
          <path d={pathData} fill={item.color} stroke="#ffffff" strokeWidth="2" />
          <text
            x={tx}
            y={ty - 8}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#1e293b"
            fontSize="18"
            fontWeight="bold"
            fontFamily="'Hind Siliguri', sans-serif"
            transform={`rotate(${rotateDeg} ${tx} ${ty})`}
          >
            {item.label}
          </text>
          <text
            x={tx}
            y={ty + 12}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#475569"
            fontSize="13"
            fontWeight="600"
            fontFamily="'Hind Siliguri', sans-serif"
            transform={`rotate(${rotateDeg} ${tx} ${ty})`}
          >
            {item.sub}
          </text>
        </g>
      );
    });
  };

  return (
    <div className="min-h-screen bg-[#fdfaf5] text-[#5d4037] font-['Hind_Siliguri',sans-serif] relative overflow-x-hidden selection:bg-[#c5a059]/20 selection:text-[#5d4037]">
      {/* Keyframe animation styles for glowing lamp and swinging lanterns */}
      <style>{`
        @keyframes pulsateGlow {
          from {
            filter: drop-shadow(0 0 10px #c5a059);
            transform: scale(1);
            opacity: 0.82;
          }
          to {
            filter: drop-shadow(0 0 45px #c5a059);
            transform: scale(1.05);
            opacity: 1;
          }
        }
        @keyframes swingMotion {
          from { transform: rotate(-8deg); }
          to   { transform: rotate(8deg); }
        }
        .hero-lamp-animated {
          animation: pulsateGlow 2s infinite alternate ease-in-out;
        }
        .lantern-svg-animated {
          animation: swingMotion 4s infinite ease-in-out alternate;
          transform-origin: top center;
        }
      `}</style>

      {/* Background Arabesque texture pattern */}
      <div
        className="fixed inset-0 pointer-events-none opacity-30 z-0"
        style={{
          backgroundImage: `url('https://www.transparenttextures.com/patterns/arabesque.png')`,
        }}
      />

      {/* Floating Copy Toast */}
      {showCopyToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100001] px-5 py-2.5 rounded-full bg-[#5d4037] text-white text-sm font-semibold shadow-2xl flex items-center gap-2 animate-bounce">
          <Check className="w-4 h-4 text-[#c5a059]" />
          <span>✅ বিকাশ নম্বর কপি হয়েছে!</span>
        </div>
      )}

      {/* Swinging Lanterns */}
      <div className="fixed top-0 left-0 w-full pointer-events-none z-10 overflow-hidden h-36">
        <svg
          className="lantern-svg-animated absolute w-12 sm:w-16 top-0 left-[8%] opacity-65 drop-shadow-[0_0_15px_#c5a059]"
          viewBox="0 0 100 120"
        >
          <path d="M50 0v20M25 20h50l8 15-8 15H25l-8-15 8-15zM25 50h50v40l-25 20-25-20V50z" fill="#ffcc00" stroke="#d4af37" strokeWidth="2" />
          <circle cx="50" cy="70" r="12" fill="#fff" opacity="0.8">
            <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite" />
          </circle>
        </svg>

        <svg
          className="lantern-svg-animated absolute w-12 sm:w-16 top-0 right-[10%] opacity-65 drop-shadow-[0_0_15px_#c5a059] [animation-delay:2s]"
          viewBox="0 0 100 120"
        >
          <path d="M50 0v20M25 20h50l8 15-8 15H25l-8-15 8-15zM25 50h50v40l-25 20-25-20V50z" fill="#ffcc00" stroke="#d4af37" strokeWidth="2" />
          <circle cx="50" cy="70" r="12" fill="#fff" opacity="0.8">
            <animate attributeName="opacity" values="0.3;1;0.3" dur="2.2s" repeatCount="indefinite" />
          </circle>
        </svg>
      </div>

      {/* Top Floating Music & Admin Buttons */}
      <div className="fixed top-4 right-4 z-40 flex items-center gap-2">
        <button
          onClick={toggleMusic}
          className="p-2.5 rounded-full bg-white/90 backdrop-blur-md border border-[#c5a059]/40 text-[#5d4037] shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={isAudioMuted ? 'গান চালু করুন' : 'গান বন্ধ করুন'}
        >
          {isAudioMuted ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4 text-[#c5a059]" />}
        </button>

        <button
          onClick={() => setIsAdminOpen(true)}
          className="p-2.5 rounded-full bg-white/90 backdrop-blur-md border border-[#c5a059]/40 text-[#5d4037] shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title="সালামি এডমিন প্যানেল"
        >
          <Lock className="w-4 h-4 text-[#c5a059]" />
        </button>
      </div>

      {/* Royal Header */}
      <header className="relative pt-20 pb-36 text-center px-4 border-b-4 border-[#c5a059] shadow-md bg-gradient-to-b from-[#fdfaf5] to-[#f7f0e3]">
        <h1 className="font-galada font-normal text-6xl sm:text-7xl md:text-8xl leading-[1.3] text-[#5d4037] tracking-normal drop-shadow-sm py-1">
          ঈদ মোবারক
        </h1>
        <span className="font-hind block text-2xl sm:text-3xl font-bold text-[#c5a059] mt-1 tracking-wide">
          - মাহিম -
        </span>
        <p className="font-hind text-base sm:text-lg text-[#7a5e52] font-medium mt-4 max-w-lg mx-auto leading-relaxed">
          ঈদের আনন্দ ছড়িয়ে পড়ুক সবার মনে <br />
          আপনাকে জানাই পবিত্র ঈদ-উল-ফিতরের শুভেচ্ছা। ঈদ মোবারক!
        </p>

        {/* Hero Lamp SVG Illustration with glowing pulsing animation */}
        <div className="hero-lamp-animated absolute -bottom-16 right-4 sm:right-16 w-24 sm:w-36 pointer-events-none drop-shadow-[0_0_25px_#c5a059]">
          <svg viewBox="0 0 100 150" className="w-full h-auto">
            <path d="M50 10 L85 45 L85 105 L50 140 L15 105 L15 45 Z" fill="#3e2723" stroke="#d4af37" strokeWidth="4" />
            <circle cx="50" cy="80" r="24" fill="#ffaa00">
              <animate attributeName="r" values="22;27;22" dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite" />
            </circle>
          </svg>
        </div>
      </header>

      {/* Main Wrapper */}
      <main className="relative -mt-20 z-20 max-w-xl mx-auto px-4 pb-24">
        <div className="bg-white rounded-[36px] border-4 border-[#c5a059] shadow-[0_30px_70px_rgba(93,64,55,0.15)] p-6 sm:p-10 text-center relative">
          <h2 className="font-hind text-xl sm:text-2xl font-bold text-[#5d4037] mb-6">
            ঈদ হোক সবার জন্য আনন্দময়
          </h2>

          {/* Dual Action Buttons */}
          {portalMode === 'main' && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fadeIn">
              <button
                onClick={() => {
                  setPortalMode('send');
                  startMusic();
                  celebrate();
                  copyPhoneNumber('01762855347');
                }}
                className="w-full sm:w-auto px-8 py-4 rounded-full bg-[#5d4037] hover:bg-[#c5a059] text-white font-bold text-lg shadow-xl shadow-[#5d4037]/20 hover:-translate-y-1 transition-all cursor-pointer"
              >
                সালামি পাঠান 💸
              </button>
              <button
                onClick={() => {
                  setPortalMode('receive');
                  startMusic();
                  celebrate();
                }}
                className="w-full sm:w-auto px-8 py-4 rounded-full bg-[#d12053] hover:bg-[#b01842] text-white font-bold text-lg shadow-xl shadow-[#d12053]/20 hover:-translate-y-1 transition-all cursor-pointer"
              >
                সালামি নিন 🎁
              </button>
            </div>
          )}

          {/* ================= PORTAL 1: সালামি পাঠান ================= */}
          {portalMode === 'send' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="text-2xl sm:text-3xl font-extrabold text-[#5d4037] leading-snug">
                ঈদের চাঁদ আকাশে <br />
                <span className="text-[#d12053] text-3xl sm:text-4xl block mt-1">সালামি দিন বিকাশে 🌙</span>
              </div>

              {/* bKash Phone Box */}
              <div
                onClick={() => copyPhoneNumber('01762855347')}
                className="p-6 rounded-3xl bg-[#fff0f5] border-3 border-dashed border-[#d12053] hover:bg-[#ffe0eb] transition-all cursor-pointer group shadow-inner"
              >
                <span className="text-xs uppercase font-extrabold text-[#d12053] tracking-widest block mb-2">
                  পার্সোনাল নম্বর
                </span>
                <h3 className="text-3xl sm:text-4xl font-extrabold text-[#d12053] font-mono tracking-wider">
                  01762 855 347
                </h3>
                <span className="text-xs font-semibold text-[#c4567a] mt-2 block group-hover:scale-105 transition-transform">
                  👆 ট্যাপ করুন — নম্বর কপি হয়ে যাবে
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  💳 বিকাশ &nbsp;|&nbsp; নগদ &nbsp;|&nbsp; রকেট
                </span>
              </div>

              <form onSubmit={handleSubmitSend} className="space-y-4 text-left">
                <div>
                  <label className="block text-sm font-bold text-[#5d4037] mb-1.5 ml-1">আপনার নাম</label>
                  <input
                    type="text"
                    required
                    value={sendName}
                    onChange={e => setSendName(e.target.value)}
                    placeholder="আপনার নাম লিখুন..."
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#fafafa] border-2 border-slate-200 text-slate-800 text-base focus:outline-none focus:border-[#c5a059] focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#5d4037] mb-1.5 ml-1">মাহিমকে কিছু বলুন (মেসেজ)</label>
                  <textarea
                    required
                    rows={3}
                    value={sendMessage}
                    onChange={e => setSendMessage(e.target.value)}
                    placeholder="আপনার ঈদের শুভেচ্ছা বা বার্তা..."
                    className="w-full px-4 py-3 rounded-2xl bg-[#fafafa] border-2 border-slate-200 text-slate-800 text-base focus:outline-none focus:border-[#c5a059] focus:bg-white transition-all resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSending}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#5d4037] to-[#c5a059] hover:from-[#4a322b] hover:to-[#b38e4a] text-white font-bold text-lg shadow-xl shadow-[#5d4037]/25 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Send className="w-5 h-5" />
                  <span>{isSending ? 'পাঠানো হচ্ছে...' : 'তথ্য পাঠান ✅'}</span>
                </button>
              </form>

              <button
                type="button"
                onClick={() => setPortalMode('main')}
                className="mt-4 text-sm font-bold text-slate-500 hover:text-[#5d4037] flex items-center justify-center gap-1 mx-auto transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>পিছনে যান</span>
              </button>
            </div>
          )}

          {/* ================= PORTAL 2: সালামি নিন ================= */}
          {portalMode === 'receive' && (
            <div className="space-y-6 animate-fadeIn text-left">
              <div className="text-center">
                <h3 className="text-xl sm:text-2xl font-bold text-[#c5a059]">
                  🎁 সালামি গ্রহণ করুন
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  আগে স্পিন ঘুরিয়ে সালামি নির্ধারণ করুন, তারপর নম্বর দিয়ে রিকোয়েস্ট পাঠান!
                </p>
              </div>

              {/* Spin Box */}
              <div
                ref={spinBoxRef}
                className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-[#fff8f0] to-[#fff3e0] border-2 border-[#c5a059] text-center shadow-inner space-y-4 scroll-mt-6"
              >
                <div className="inline-block px-3 py-1 rounded-full bg-[#fff0f5] border border-[#d12053] text-[#d12053] text-xs font-bold">
                  {spinCount >= MAX_SPINS ? '🔒 স্পিন শেষ!' : `🎰 স্পিন বাকি: ${MAX_SPINS - spinCount}`}
                </div>

                {/* Spin Wheel Container */}
                <div className="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto my-2">
                  {/* Wheel Pointer — static centered wrapper + crisp rotating needle pin */}
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                    <div ref={pointerRef} className="origin-top transition-transform duration-75 ease-out">
                      <svg width="24" height="32" viewBox="0 0 24 32" className="drop-shadow-[0_3px_6px_rgba(209,32,83,0.45)]">
                        <path
                          d="M12 31 L2.5 9 A9.5 9.5 0 0 1 21.5 9 Z"
                          fill="#d12053"
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <circle cx="12" cy="10" r="3.2" fill="#ffe66d" stroke="#ffffff" strokeWidth="1.2" />
                      </svg>
                    </div>
                  </div>

                  {/* SVG Wheel */}
                  <svg
                    ref={wheelRef}
                    id="nativeSpinWheel"
                    className="w-full h-full rounded-full border-[6px] border-[#c5a059] shadow-xl origin-center will-change-transform"
                    viewBox="0 0 400 400"
                  >
                    {renderWheelSegments()}
                  </svg>

                  {/* Wheel Center Button / Knob */}
                  <div className="font-galada absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-gradient-to-br from-[#e8c97a] to-[#c5a059] border-4 border-white shadow-lg z-20 flex items-center justify-center text-white text-sm leading-none pt-0.5">
                    ঈদ
                  </div>
                </div>

                {/* Spin Action Button */}
                <button
                  type="button"
                  disabled={isSpinning || spinCount >= MAX_SPINS}
                  onClick={handleDoSpin}
                  className="px-8 py-3 rounded-full bg-gradient-to-r from-[#d12053] to-[#ff6b8a] hover:from-[#b81844] hover:to-[#ff5577] text-white font-bold text-base shadow-lg shadow-[#d12053]/30 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 cursor-pointer mx-auto block"
                >
                  {isSpinning ? '🎰 ঘুরছে...' : spinCount >= MAX_SPINS ? '🔒 স্পিন শেষ' : spinCount > 0 ? '🔄 আবার স্পিন করুন' : '🎰 স্পিন করুন!'}
                </button>

                {/* Won Result Badge */}
                {wonAmount && (
                  <div className="pt-2 animate-fadeIn space-y-2">
                    <span className="text-xs font-bold text-[#5d4037] block">🎉 আপনার সালামি নির্ধারিত হয়েছে:</span>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#d12053] bg-[#fff0f5] border-2 border-[#d12053] py-2 px-4 rounded-2xl inline-block shadow-sm">
                      {wonAmount} 🎁
                    </div>
                    {nearMissNote && (
                      <p className="text-xs sm:text-sm font-semibold text-[#7a5e52]">
                        {nearMissNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Claim Salami Form */}
              <form onSubmit={handleSubmitReceive} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-[#5d4037] mb-1.5 ml-1">আপনার নাম</label>
                  <input
                    type="text"
                    required
                    value={receiveName}
                    onChange={e => setReceiveName(e.target.value)}
                    placeholder="আপনার নাম লিখুন..."
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#fafafa] border-2 border-slate-200 text-slate-800 text-base focus:outline-none focus:border-[#c5a059] focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#5d4037] mb-1.5 ml-1">বিকাশ / নগদ নম্বর</label>
                  <input
                    type="tel"
                    required
                    value={receivePhone}
                    onChange={e => setReceivePhone(e.target.value)}
                    placeholder="০১৭XXXXXXXX"
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#fafafa] border-2 border-slate-200 text-slate-800 text-base focus:outline-none focus:border-[#c5a059] focus:bg-white transition-all font-mono"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#5d4037] mb-1.5 ml-1">মাহিমকে কিছু বলুন (মেসেজ)</label>
                  <textarea
                    rows={2}
                    value={receiveMessage}
                    onChange={e => setReceiveMessage(e.target.value)}
                    placeholder="সালামি নেওয়ার সাথে ছোট্ট একটি বার্তা..."
                    className="w-full px-4 py-3 rounded-2xl bg-[#fafafa] border-2 border-slate-200 text-slate-800 text-base focus:outline-none focus:border-[#c5a059] focus:bg-white transition-all resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isClaiming || !hasWon}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#d12053] to-[#c5a059] hover:from-[#ba1946] hover:to-[#b38e4a] text-white font-bold text-lg shadow-xl shadow-[#d12053]/25 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Gift className="w-5 h-5" />
                  <span>{isClaiming ? 'পাঠানো হচ্ছে...' : 'সালামি রিকোয়েস্ট পাঠান ✅'}</span>
                </button>

                {!hasWon && (
                  <p className="text-center text-xs font-semibold text-[#c5a059]">
                    ⬆️ আগে স্পিন করুন, তারপর সাবমিট বাটন সচল হবে
                  </p>
                )}
              </form>

              <button
                type="button"
                onClick={() => setPortalMode('main')}
                className="mt-4 text-sm font-bold text-slate-500 hover:text-[#5d4037] flex items-center justify-center gap-1 mx-auto transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>পিছনে যান</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer info */}
        <footer className="mt-8 text-center text-xs text-slate-500 tracking-wider">
          <p>Eid Mubarak {new Date().getFullYear()} | Created & Designed by Mahim</p>
        </footer>
      </main>

      {/* Floating WhatsApp Chat Popup (same system as homepage) */}
      <WhatsAppButton positionClassName="fixed bottom-5 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end font-sans select-none" />

      {/* ================= MODAL 1: Celebration Image Popup (সালামি পাঠানোর পর) ================= */}
      {showImagePopup && (
        <div
          className="fixed inset-0 z-[100005] bg-black/85 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowImagePopup(false)}
        >
          <div
            className="relative max-w-md w-full bg-slate-900 rounded-3xl overflow-hidden shadow-2xl animate-scaleUp"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setShowImagePopup(false)}
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-[#d12053] text-white flex items-center justify-center font-bold text-sm shadow-md hover:scale-110 transition-transform"
            >
              ✕
            </button>
            <img
              src="https://res.cloudinary.com/dcualfhwm/image/upload/v1779542480/eid6b_ux5bku.jpg"
              alt="ঈদ মোবারক"
              className="w-full h-auto max-h-[75vh] object-contain"
            />
            <div className="p-4 text-center bg-[#5d4037] text-white">
              <h4 className="text-lg font-bold">ধন্যবাদ! ঈদ মোবারক 🌙</h4>
              <p className="text-xs text-amber-200 mt-1">আপনার সালামির তথ্য সফলভাবে জমা হয়েছে!</p>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: Sharable Digital Eid Salami Card (সালামি নেওয়ার পর) ================= */}
      {showSuccessCardModal && cardDataUrl && (
        <div
          className="fixed inset-0 z-[100005] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowSuccessCardModal(false)}
        >
          <div
            className="relative max-w-lg w-full bg-white rounded-3xl p-5 sm:p-6 shadow-2xl text-center space-y-4 animate-scaleUp max-h-[92vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setShowSuccessCardModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <span className="text-3xl">🎉</span>
              <h3 className="text-xl sm:text-2xl font-bold text-[#5d4037]">সালামি কনফার্মড!</h3>
              <p className="text-xs sm:text-sm text-slate-600">
                স্পিনের ফলাফলের উপর ভিত্তি করে আপনার সালামির পরিমাণ <strong className="text-[#d12053] font-bold">{wonAmount}</strong> নির্ধারণ করা হয়েছে। খুব দ্রুত আপনার বিকাশ নম্বরে পৌঁছে যাবে।
              </p>
            </div>

            {/* Generated Card Image Preview */}
            <div className="rounded-2xl overflow-hidden border-2 border-[#c5a059]/40 shadow-lg">
              <img src={cardDataUrl} alt="Eid Salami Card" className="w-full h-auto" />
            </div>

            {/* Download & Share Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => downloadSalamiCard(cardDataUrl, receiveName)}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-[#5d4037] hover:bg-[#4a322b] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>কার্ড ডাউনলোড করুন</span>
              </button>

              <button
                onClick={() => shareSalamiCard(cardDataUrl, receiveName, wonAmount)}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>বন্ধুদের সাথে শেয়ার করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Salami Admin Panel Modal */}
      <SalamiAdminModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
      />
    </div>
  );
}

export default SalamiPage;
