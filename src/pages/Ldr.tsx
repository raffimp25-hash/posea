import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  FlipHorizontal2,
  Heart,
  Info,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  UserX,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { FramePickField } from '../components/FramePickField';
import { celebrate } from '../lib/celebrate';
import {
  EXPORT_IMAGE_MIME,
  EXPORT_IMAGE_QUALITY,
  canShareFiles,
  canvasToBlob,
  requestSaveTarget,
  saveWithTarget,
  shareFile,
} from '../features/export/exporters';
import { MONO } from '../features/frames/draw-utils';
import { FRAME_MAP, layoutForFrame } from '../features/frames/frames';
import { composeLdrResult, ldrResultFilename } from '../features/ldr/compose';
import { pickPosePrompt } from '../features/ldr/prompts';
import {
  LDR_CHAT_LIMIT,
  LDR_CHAT_MAX,
  LDR_CODE_LENGTH,
  LDR_CONNECT_TIMEOUT_MS,
  LDR_COUNTDOWN,
  LDR_DEFAULT_FRAME_ID,
  LDR_FLASH_MS,
  LDR_HOST_TIMEOUT_MS,
  LDR_MAX_POSES,
  LDR_NAME_MAX,
  LDR_PHOTO_HEIGHT,
  LDR_PHOTO_WIDTH,
  LDR_POSE_BANNER_MS,
  LDR_POSE_GAP_MS,
  LDR_REMOTE_WAIT_MS,
  LDR_START_BUFFER_MS,
  LDR_TEXT,
  cleanChatText,
  cleanName,
  copyText,
  generateRoomCode,
  hostPeerIdFor,
  isValidRoomCode,
  ldrPosesFor,
  normalizeRoomCode,
  parseLdrMessage,
  resolveLdrFrameId,
  roomLinkFor,
  type LdrMessage,
  type LdrRole,
} from '../features/ldr/signaling';
import { wait } from '../features/media/files';
import '../styles/ldr.css';

type Phase = 'lobby' | 'host-connecting' | 'host-waiting' | 'guest-connecting' | 'room' | 'result';
type LobbyErrorKind = 'offline' | 'not-found' | 'full' | 'timeout' | 'generic';

interface ChatItem {
  id: string;
  mine: boolean;
  by: string;
  text: string;
  ts: number;
}

interface PoseBanner {
  key: number;
  text: string;
  by: string;
  mine: boolean;
}

interface ShootState {
  index: number;
  count: number;
  phase: 'count' | 'flash' | 'gap';
  hint: string | null;
  total: number;
}

interface ResultData {
  local: (string | null)[];
  remote: (string | null)[];
  frameId: string;
  date: Date;
}

function emptyPhotos(count: number = LDR_MAX_POSES): (string | null)[] {
  return Array.from({ length: count }, () => null);
}

function stopStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Track already ended.
    }
  });
}

function attachVideo(el: HTMLVideoElement | null, stream: MediaStream | null): void {
  if (!el) return;
  if (el.srcObject !== stream) el.srcObject = stream;
  if (stream) void el.play().catch(() => undefined);
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

function cameraErrorText(err: unknown): string {
  let name = '';
  if (err instanceof DOMException) name = err.name;
  else if (err && typeof err === 'object' && 'name' in err) name = String((err as { name: unknown }).name);
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Akses kamera ditolak. Izinkan kamera di setelan peramban, lalu tekan “Coba lagi”.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return 'Kamera tidak ditemukan di perangkat ini. Sambungkan kamera, lalu tekan “Coba lagi”.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu tekan “Coba lagi”.';
  }
  return 'Kamera gagal dinyalakan. Periksa izin kamera di peramban, lalu tekan “Coba lagi”.';
}

function peerErrorType(err: unknown): string {
  if (err && typeof err === 'object' && 'type' in err) return String((err as { type: unknown }).type);
  return '';
}

function isNetworkErrorType(type: string): boolean {
  return (
    type === 'network' ||
    type === 'server-error' ||
    type === 'socket-error' ||
    type === 'socket-closed' ||
    type === 'browser-incompatible' ||
    type === 'disconnected'
  );
}

export default function Ldr() {
  usePageTitle('Bilik Foto LDR');
  const [searchParams] = useSearchParams();
  const inviteCode = normalizeRoomCode(searchParams.get('room') ?? '');
  const invited = isValidRoomCode(inviteCode);

  /* ------------------------------ render state ------------------------------ */
  const [phase, setPhase] = useState<Phase>('lobby');
  const [name, setName] = useState('');
  const [codeInput, setCodeInput] = useState(() => (invited ? inviteCode : ''));
  const [nameError, setNameError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [frameId, setFrameId] = useState<string | null>(null);
  const [frameError, setFrameError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'live' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [lobbyError, setLobbyError] = useState<{ kind: LobbyErrorKind; text: string } | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [remoteName, setRemoteName] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mirror, setMirror] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [copyNotice, setCopyNotice] = useState<{ tone: 'ok' | 'info'; text: string } | null>(null);
  const [chat, setChat] = useState<ChatItem[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [poseBanner, setPoseBanner] = useState<PoseBanner | null>(null);
  const [lastPose, setLastPose] = useState<string | null>(null);
  const [shoot, setShoot] = useState<ShootState | null>(null);
  const [sessionRunning, setSessionRunning] = useState(false);
  const [sessionNote, setSessionNote] = useState<string | null>(null);
  const [localPhotos, setLocalPhotos] = useState<(string | null)[]>(emptyPhotos);
  const [remotePhotos, setRemotePhotos] = useState<(string | null)[]>(emptyPhotos);
  const [partnerLeft, setPartnerLeft] = useState(false);
  const [netNotice, setNetNotice] = useState<string | null>(null);
  const [resultData, setResultData] = useState<ResultData | null>(null);
  const [resultCanvas, setResultCanvas] = useState<HTMLCanvasElement | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [shareSupported, setShareSupported] = useState(false);
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [composeNonce, setComposeNonce] = useState(0);
  const [resultHostEl, setResultHostEl] = useState<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState<'png' | 'share' | null>(null);
  const [resultStatus, setResultStatus] = useState<{ tone: 'ok' | 'info' | 'error'; text: string } | null>(null);

  /* ---------------------------------- refs ---------------------------------- */
  const aliveRef = useRef(true);
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const cameraPendingRef = useRef<Promise<MediaStream | null> | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<Phase>('lobby');
  const roleRef = useRef<LdrRole | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const frameIdRef = useRef<string | null>(null);
  const myNameRef = useRef('');
  const remoteNameRef = useRef<string | null>(null);
  const mirrorRef = useRef(true);
  const micOnRef = useRef(true);
  const camOnRef = useRef(true);
  const chatSeqRef = useRef(0);
  const bannerSeqRef = useRef(0);
  const lastPoseRef = useRef<string | null>(null);
  const sessionIdRef = useRef(0);
  const sessionRunningRef = useRef(false);
  const localPhotosRef = useRef<(string | null)[]>(emptyPhotos());
  const remotePhotosRef = useRef<(string | null)[]>(emptyPhotos());
  const connectTimerRef = useRef<number | null>(null);
  const poseTimerRef = useRef<number | null>(null);
  const pendingRef = useRef(false);
  const leftRef = useRef(false);
  const lastIntentRef = useRef<'host' | 'guest'>('host');

  const localVideoCb = useCallback(
    (el: HTMLVideoElement | null) => {
      localVideoRef.current = el;
      attachVideo(el, localStream);
    },
    [localStream],
  );

  const remoteVideoCb = useCallback(
    (el: HTMLVideoElement | null) => {
      remoteVideoRef.current = el;
      attachVideo(el, remoteStream);
    },
    [remoteStream],
  );

  /* ------------------------------- small helpers ------------------------------ */
  const updatePhase = (next: Phase) => {
    phaseRef.current = next;
    if (aliveRef.current) setPhase(next);
  };

  const setRoomCodeBoth = (code: string | null) => {
    roomCodeRef.current = code;
    if (aliveRef.current) setRoomCode(code);
  };

  const clearConnectTimer = () => {
    if (connectTimerRef.current !== null) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
  };

  const clearPoseTimer = () => {
    if (poseTimerRef.current !== null) {
      window.clearTimeout(poseTimerRef.current);
      poseTimerRef.current = null;
    }
  };

  const sendMessage = (msg: LdrMessage): boolean => {
    const conn = connRef.current;
    if (!conn || !conn.open) return false;
    try {
      const result = conn.send(msg);
      if (result && typeof result.catch === 'function') void result.catch(() => undefined);
      return true;
    } catch {
      return false;
    }
  };

  const stopRemote = () => {
    const rs = remoteStreamRef.current;
    remoteStreamRef.current = null;
    if (rs) stopStream(rs);
    if (aliveRef.current) setRemoteStream(null);
  };

  const applyTracks = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = micOnRef.current;
    });
    stream.getVideoTracks().forEach((track) => {
      track.enabled = camOnRef.current;
    });
  };

  const toggleMic = () => {
    const next = !micOnRef.current;
    micOnRef.current = next;
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOnRef.current;
    camOnRef.current = next;
    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
    setCamOn(next);
  };

  const toggleMirror = () => {
    const next = !mirrorRef.current;
    mirrorRef.current = next;
    setMirror(next);
  };

  const ensureCamera = (): Promise<MediaStream | null> => {
    if (localStreamRef.current) return Promise.resolve(localStreamRef.current);
    if (cameraPendingRef.current) return cameraPendingRef.current;

    const task = (async (): Promise<MediaStream | null> => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        if (aliveRef.current) {
          setCameraState('error');
          setCameraError(
            'Peramban ini tidak menyediakan akses kamera. Buka Posea lewat peramban terbaru di alamat aman (HTTPS atau localhost), lalu coba lagi.',
          );
        }
        return null;
      }
      if (aliveRef.current) {
        setCameraState('starting');
        setCameraError(null);
      }
      const video: MediaTrackConstraints = { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } };
      let stream: MediaStream | null = null;
      let lastError: unknown = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      } catch (err) {
        lastError = err;
        // Mic missing or denied: retry video-only so the booth still works.
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
        } catch (err2) {
          lastError = err2;
          stream = null;
        }
      }
      if (!aliveRef.current) {
        if (stream) stopStream(stream);
        return null;
      }
      if (!stream) {
        setCameraState('error');
        setCameraError(cameraErrorText(lastError));
        return null;
      }
      localStreamRef.current = stream;
      applyTracks();
      setLocalStream(stream);
      setCameraState('live');
      setCameraError(null);
      return stream;
    })().finally(() => {
      cameraPendingRef.current = null;
    });
    cameraPendingRef.current = task;
    return task;
  };

  const startPoseForAll = (text: string, by: string, mine: boolean) => {
    bannerSeqRef.current += 1;
    lastPoseRef.current = text;
    clearPoseTimer();
    if (aliveRef.current) {
      setPoseBanner({ key: bannerSeqRef.current, text, by, mine });
      setLastPose(text);
    }
    poseTimerRef.current = window.setTimeout(() => {
      poseTimerRef.current = null;
      if (aliveRef.current) setPoseBanner(null);
    }, LDR_POSE_BANNER_MS);
  };

  const sendPose = () => {
    if (phaseRef.current !== 'room' || leftRef.current) return;
    const text = pickPosePrompt(lastPoseRef.current);
    const me = myNameRef.current || 'Kamu';
    startPoseForAll(text, me, true);
    sendMessage({ t: 'pose', text, by: me });
  };

  const pushChat = (item: ChatItem) => {
    if (!aliveRef.current) return;
    setChat((prev) => [...prev, item].slice(-LDR_CHAT_LIMIT));
  };

  const sendChat = (e?: FormEvent) => {
    e?.preventDefault();
    if (leftRef.current || phaseRef.current !== 'room') return;
    const text = cleanChatText(chatDraft);
    if (!text) return;
    const ts = Date.now();
    if (!sendMessage({ t: 'chat', text, ts })) {
      if (aliveRef.current) setNetNotice('Pesan belum terkirim karena koneksi ke temanmu terputus.');
      return;
    }
    chatSeqRef.current += 1;
    pushChat({ id: `me-${ts}-${chatSeqRef.current}`, mine: true, by: myNameRef.current || 'Kamu', text, ts });
    setChatDraft('');
  };

  /* ------------------------------ capture + session ---------------------------- */
  const captureLocalPhoto = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = LDR_PHOTO_WIDTH;
    canvas.height = LDR_PHOTO_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1B1E22';
      ctx.fillRect(0, 0, LDR_PHOTO_WIDTH, LDR_PHOTO_HEIGHT);
      const video = localVideoRef.current;
      const vw = video?.videoWidth ?? 0;
      const vh = video?.videoHeight ?? 0;
      if (video && video.readyState >= 2 && vw > 0 && vh > 0) {
        const scale = Math.max(LDR_PHOTO_WIDTH / vw, LDR_PHOTO_HEIGHT / vh);
        const sw = LDR_PHOTO_WIDTH / scale;
        const sh = LDR_PHOTO_HEIGHT / scale;
        const sx = (vw - sw) / 2;
        const sy = Math.max(0, (vh - sh) * 0.42);
        ctx.save();
        if (mirrorRef.current) {
          ctx.translate(LDR_PHOTO_WIDTH, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, LDR_PHOTO_WIDTH, LDR_PHOTO_HEIGHT);
        ctx.restore();
      } else {
        // Never hang the sequence when the video has no frame yet.
        ctx.fillStyle = 'rgba(243, 240, 233, 0.55)';
        ctx.font = `500 20px ${MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Kamera belum siap', LDR_PHOTO_WIDTH / 2, LDR_PHOTO_HEIGHT / 2);
      }
    }
    try {
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return '';
    }
  };

  const cancelSession = () => {
    sessionIdRef.current += 1;
    sessionRunningRef.current = false;
    if (aliveRef.current) {
      setShoot(null);
      setSessionRunning(false);
      setSessionNote(null);
    }
  };

  const remoteMissing = (total: number): boolean =>
    Array.from({ length: total }, (_, i) => remotePhotosRef.current[i] ?? null).some((x) => !x);

  const finishSession = async (id: number, total: number) => {
    if (remoteMissing(total)) {
      if (aliveRef.current) setSessionNote('Menunggu foto dari temanmu…');
      const deadline = Date.now() + LDR_REMOTE_WAIT_MS;
      while (Date.now() < deadline) {
        await wait(150);
        if (!aliveRef.current || sessionIdRef.current !== id) return;
        if (!remoteMissing(total)) break;
      }
    }
    if (!aliveRef.current || sessionIdRef.current !== id) return;
    const local = Array.from({ length: total }, (_, i) => localPhotosRef.current[i] ?? null);
    const remote = Array.from({ length: total }, (_, i) => remotePhotosRef.current[i] ?? null);
    sessionRunningRef.current = false;
    sessionIdRef.current += 1;
    setShoot(null);
    setSessionRunning(false);
    setSessionNote(null);
    setResultStatus(null);
    setResultCanvas(null);
    setResultBlob(null);
    setShareSupported(false);
    setComposeError(null);
    setResultData({ local, remote, frameId: resolveLdrFrameId(frameIdRef.current), date: new Date() });
    updatePhase('result');
  };

  const runSession = async (id: number, total: number) => {
    for (let k = 0; k < total; k++) {
      if (!aliveRef.current || sessionIdRef.current !== id) return;
      setSessionNote(`Mengambil pose ${k + 1} dari ${total}…`);
      for (let c = LDR_COUNTDOWN; c >= 1; c--) {
        if (!aliveRef.current || sessionIdRef.current !== id) return;
        setShoot({ index: k, count: c, phase: 'count', hint: lastPoseRef.current, total });
        await wait(1000);
        if (!aliveRef.current || sessionIdRef.current !== id) return;
      }
      const data = captureLocalPhoto();
      setShoot({ index: k, count: 0, phase: 'flash', hint: lastPoseRef.current, total });
      if (data) {
        localPhotosRef.current = [...localPhotosRef.current];
        localPhotosRef.current[k] = data;
        setLocalPhotos([...localPhotosRef.current]);
        sendMessage({ t: 'photo', index: k, data });
      }
      setSessionNote(`Pose ${k + 1} dari ${total} tersimpan.`);
      await wait(LDR_FLASH_MS);
      if (!aliveRef.current || sessionIdRef.current !== id) return;
      setShoot({ index: k, count: 0, phase: 'gap', hint: lastPoseRef.current, total });
      await wait(LDR_POSE_GAP_MS - LDR_FLASH_MS);
      if (!aliveRef.current || sessionIdRef.current !== id) return;
    }
    await finishSession(id, total);
  };

  const startSession = (starterBy: string, mine: boolean) => {
    if (sessionRunningRef.current || leftRef.current || phaseRef.current !== 'room') return;
    const conn = connRef.current;
    if (!conn || !conn.open) return;
    sessionRunningRef.current = true;
    const id = ++sessionIdRef.current;
    const activeFrameId = resolveLdrFrameId(frameIdRef.current);
    const total = ldrPosesFor(activeFrameId);
    localPhotosRef.current = emptyPhotos(total);
    remotePhotosRef.current = emptyPhotos(total);
    setLocalPhotos(emptyPhotos(total));
    setRemotePhotos(emptyPhotos(total));
    setSessionRunning(true);
    setSessionNote('Bersiap…');
    setShoot(null);
    setPoseBanner(null);
    setCopyNotice(null);
    setNetNotice(null);
    setResultData(null);
    setResultStatus(null);
    if (mine) {
      sendMessage({ t: 'shoot', by: starterBy, frameId: activeFrameId, poses: total, countdown: LDR_COUNTDOWN });
    }
    void (async () => {
      await wait(LDR_START_BUFFER_MS);
      if (!aliveRef.current || sessionIdRef.current !== id) return;
      await runSession(id, total);
    })();
  };

  /* ------------------------------- peer plumbing ------------------------------ */
  const closePeer = () => {
    clearConnectTimer();
    const call = callRef.current;
    callRef.current = null;
    if (call) {
      try {
        call.close();
      } catch {
        // Already closed.
      }
    }
    const conn = connRef.current;
    connRef.current = null;
    if (conn) {
      try {
        conn.close();
      } catch {
        // Already closed.
      }
    }
    const peer = peerRef.current;
    peerRef.current = null;
    if (peer) {
      try {
        if (!peer.destroyed) peer.destroy();
      } catch {
        // Already destroyed.
      }
    }
  };

  const resetRoomState = () => {
    leftRef.current = false;
    remoteNameRef.current = null;
    lastPoseRef.current = null;
    localPhotosRef.current = emptyPhotos();
    remotePhotosRef.current = emptyPhotos();
    if (!aliveRef.current) return;
    setPartnerLeft(false);
    setRemoteName(null);
    setLocalPhotos(emptyPhotos());
    setRemotePhotos(emptyPhotos());
    setChat([]);
    setChatDraft('');
    setPoseBanner(null);
    setLastPose(null);
    setNetNotice(null);
    setCopyNotice(null);
    setResultData(null);
    setResultCanvas(null);
    setResultBlob(null);
    setShareSupported(false);
    setComposeError(null);
    setComposing(false);
    setResultStatus(null);
    setBusy(null);
  };

  const goLobby = () => {
    sessionIdRef.current += 1;
    sessionRunningRef.current = false;
    clearPoseTimer();
    closePeer();
    stopRemote();
    const ls = localStreamRef.current;
    localStreamRef.current = null;
    if (ls) stopStream(ls);
    resetRoomState();
    if (roleRef.current !== 'host') {
      frameIdRef.current = null;
      if (aliveRef.current) setFrameId(null);
    }
    roleRef.current = null;
    setRoomCodeBoth(null);
    pendingRef.current = false;
    if (aliveRef.current) {
      setLocalStream(null);
      setCameraState('idle');
      setCameraError(null);
      setLobbyError(null);
      setCodeError(null);
      setNameError(null);
      setFrameError(null);
      setShoot(null);
      setSessionRunning(false);
      setSessionNote(null);
      setPending(false);
    }
    updatePhase('lobby');
  };

  const failToLobby = (kind: LobbyErrorKind, text: string) => {
    sessionIdRef.current += 1;
    sessionRunningRef.current = false;
    clearPoseTimer();
    closePeer();
    stopRemote();
    resetRoomState();
    if (roleRef.current !== 'host') {
      frameIdRef.current = null;
      if (aliveRef.current) setFrameId(null);
    }
    roleRef.current = null;
    setRoomCodeBoth(null);
    if (aliveRef.current) {
      setShoot(null);
      setSessionRunning(false);
      setSessionNote(null);
      setLobbyError({ kind, text });
    }
    updatePhase('lobby');
  };

  const handlePartnerLeft = () => {
    if (leftRef.current) return;
    leftRef.current = true;
    sessionIdRef.current += 1;
    sessionRunningRef.current = false;
    clearPoseTimer();
    closePeer();
    stopRemote();
    if (aliveRef.current) {
      setPartnerLeft(true);
      setShoot(null);
      setSessionRunning(false);
      setSessionNote(null);
      setCopyNotice(null);
      setPoseBanner(null);
      setNetNotice(null);
      setPending(false);
    }
  };

  const wireCall = (call: MediaConnection) => {
    call.on('stream', (stream: MediaStream) => {
      if (callRef.current !== call) return;
      const old = remoteStreamRef.current;
      if (old && old !== stream) stopStream(old);
      remoteStreamRef.current = stream;
      if (aliveRef.current) setRemoteStream(stream);
    });
    call.on('close', () => {
      if (callRef.current !== call) return;
      callRef.current = null;
      const ph = phaseRef.current;
      if (ph === 'room' || ph === 'result') {
        if (connRef.current) {
          connRef.current = null;
          handlePartnerLeft();
        }
      } else if (ph === 'host-waiting') {
        // A visitor hung up before saying hello; keep the room open for the real guest.
        const conn = connRef.current;
        connRef.current = null;
        if (conn) {
          try {
            conn.close();
          } catch {
            // Already closed.
          }
        }
        stopRemote();
      }
    });
  };

  const handleConnClosed = () => {
    connRef.current = null;
    const call = callRef.current;
    callRef.current = null;
    if (call) {
      try {
        call.close();
      } catch {
        // Already closed.
      }
    }
    const ph = phaseRef.current;
    if (ph === 'host-waiting' || ph === 'host-connecting') {
      // Someone peeked in and left before saying hello; keep waiting for the real guest.
      stopRemote();
      return;
    }
    if (ph === 'guest-connecting') return;
    handlePartnerLeft();
  };

  const enterRoom = (partnerName: string, roomFrameId?: string | null) => {
    clearConnectTimer();
    remoteNameRef.current = partnerName;
    leftRef.current = false;
    const activeFrameId = resolveLdrFrameId(roomFrameId ?? frameIdRef.current);
    frameIdRef.current = activeFrameId;
    const total = ldrPosesFor(activeFrameId);
    if (!aliveRef.current) return;
    setFrameId(activeFrameId);
    setFrameError(null);
    setRemoteName(partnerName);
    setPartnerLeft(false);
    setNetNotice(null);
    setCopyNotice(null);
    setLobbyError(null);
    if (phaseRef.current !== 'room') {
      localPhotosRef.current = emptyPhotos(total);
      remotePhotosRef.current = emptyPhotos(total);
      lastPoseRef.current = null;
      setLocalPhotos(emptyPhotos(total));
      setRemotePhotos(emptyPhotos(total));
      setChat([]);
      setChatDraft('');
      setPoseBanner(null);
      setLastPose(null);
      setShoot(null);
      setSessionRunning(false);
      setSessionNote(null);
      setResultData(null);
      setResultCanvas(null);
      setResultBlob(null);
      setShareSupported(false);
      setResultStatus(null);
      setComposeError(null);
      setComposing(false);
      setBusy(null);
      updatePhase('room');
    }
  };

  const handleMessage = (msg: LdrMessage, conn: DataConnection) => {
    if (connRef.current !== conn) return;
    switch (msg.t) {
      case 'full': {
        if (roleRef.current !== 'guest') return;
        failToLobby('full', LDR_TEXT.full);
        return;
      }
      case 'hello': {
        if (phaseRef.current === 'room' || phaseRef.current === 'result') return;
        if (roleRef.current === 'host') {
          const hostFrameId = resolveLdrFrameId(frameIdRef.current);
          sendMessage({ t: 'hello', name: myNameRef.current || 'Teman', frameId: hostFrameId });
          enterRoom(msg.name, hostFrameId);
          return;
        }
        if (roleRef.current === 'guest') {
          // The host chose the frame before opening the room; guests follow it.
          enterRoom(msg.name, msg.frameId ? resolveLdrFrameId(msg.frameId) : LDR_DEFAULT_FRAME_ID);
        }
        return;
      }
      case 'pose': {
        startPoseForAll(msg.text, msg.by || remoteNameRef.current || 'Teman', false);
        return;
      }
      case 'chat': {
        chatSeqRef.current += 1;
        pushChat({
          id: `them-${msg.ts}-${chatSeqRef.current}`,
          mine: false,
          by: remoteNameRef.current || 'Teman',
          text: msg.text,
          ts: msg.ts,
        });
        return;
      }
      case 'shoot': {
        if (phaseRef.current !== 'room') return;
        startSession(msg.by || remoteNameRef.current || 'Teman', false);
        return;
      }
      case 'photo': {
        remotePhotosRef.current = [...remotePhotosRef.current];
        remotePhotosRef.current[msg.index] = msg.data;
        if (aliveRef.current) setRemotePhotos([...remotePhotosRef.current]);
        return;
      }
      default:
        return;
    }
  };

  const wireConn = (conn: DataConnection, side: LdrRole) => {
    let helloSent = false;
    const sendHello = () => {
      if (helloSent) return;
      helloSent = true;
      if (side === 'host') {
        sendMessage({
          t: 'hello',
          name: myNameRef.current || 'Teman',
          frameId: resolveLdrFrameId(frameIdRef.current),
        });
      } else {
        sendMessage({ t: 'hello', name: myNameRef.current || 'Teman' });
      }
    };
    conn.on('open', () => {
      if (connRef.current !== conn) return;
      // Both sides greet on open; the host's hello is the reply the guest waits for.
      sendHello();
    });
    conn.on('data', (raw: unknown) => {
      if (connRef.current !== conn) return;
      const msg = parseLdrMessage(raw);
      if (msg) handleMessage(msg, conn);
    });
    conn.on('close', () => {
      if (connRef.current !== conn) return;
      handleConnClosed();
    });
    conn.on('error', () => {
      if (connRef.current !== conn) return;
      if (side === 'guest' && phaseRef.current === 'guest-connecting') {
        failToLobby('timeout', LDR_TEXT.callFailed);
      }
    });
    if (conn.open) sendHello();
  };

  const handleHostCall = (call: MediaConnection) => {
    const conn = connRef.current;
    if (!conn || conn.peer !== call.peer || callRef.current || leftRef.current) {
      try {
        call.close();
      } catch {
        // Already closed.
      }
      return;
    }
    const stream = localStreamRef.current;
    callRef.current = call;
    try {
      if (stream) call.answer(stream);
      else call.answer();
    } catch {
      callRef.current = null;
      try {
        call.close();
      } catch {
        // Already closed.
      }
      return;
    }
    wireCall(call);
  };

  const handleHostConnection = (conn: DataConnection) => {
    if (connRef.current) {
      // The room already has its two people: tell this visitor it is full, then hang up.
      try {
        const result = conn.send({ t: 'full' });
        if (result && typeof result.catch === 'function') void result.catch(() => undefined);
      } catch {
        // Channel never opened; nothing to tell.
      }
      window.setTimeout(() => {
        try {
          conn.close();
        } catch {
          // Already closed.
        }
      }, 800);
      return;
    }
    connRef.current = conn;
    wireConn(conn, 'host');
  };

  const openHostPeer = (code: string, isRetry: boolean) => {
    closePeer();
    const peer = new Peer(hostPeerIdFor(code), { debug: 0 });
    peerRef.current = peer;
    setRoomCodeBoth(code);
    updatePhase('host-connecting');
    connectTimerRef.current = window.setTimeout(() => {
      connectTimerRef.current = null;
      if (peerRef.current === peer && (phaseRef.current === 'host-connecting' || phaseRef.current === 'host-waiting')) {
        failToLobby('offline', LDR_TEXT.offline);
      }
    }, LDR_HOST_TIMEOUT_MS);

    peer.on('open', () => {
      if (peerRef.current !== peer) return;
      clearConnectTimer();
      updatePhase('host-waiting');
    });
    peer.on('connection', (conn) => {
      if (peerRef.current !== peer) return;
      handleHostConnection(conn);
    });
    peer.on('call', (call) => {
      if (peerRef.current !== peer) return;
      handleHostCall(call);
    });
    peer.on('disconnected', () => {
      if (peerRef.current !== peer) return;
      if (phaseRef.current === 'room' || phaseRef.current === 'result') return;
      try {
        if (!peer.destroyed) peer.reconnect();
      } catch {
        // Reconnect is best-effort; errors are reported through the error handler.
      }
    });
    peer.on('error', (err) => {
      if (peerRef.current !== peer) return;
      const type = peerErrorType(err);
      if (phaseRef.current === 'room' || phaseRef.current === 'result') {
        // An established peer-to-peer call does not need the broker any more.
        if (isNetworkErrorType(type) && aliveRef.current) setNetNotice(LDR_TEXT.brokerTrouble);
        return;
      }
      if (type === 'unavailable-id') {
        if (!isRetry) {
          let next = generateRoomCode();
          for (let i = 0; i < 6 && next === code; i++) next = generateRoomCode();
          openHostPeer(next, true);
          return;
        }
        failToLobby('generic', LDR_TEXT.hostIdTaken);
        return;
      }
      if (isNetworkErrorType(type)) failToLobby('offline', LDR_TEXT.offline);
      else failToLobby('generic', LDR_TEXT.generic);
    });
  };

  const beginHost = (clean: string) => {
    myNameRef.current = clean;
    roleRef.current = 'host';
    lastIntentRef.current = 'host';
    remoteNameRef.current = null;
    leftRef.current = false;
    if (aliveRef.current) {
      setLobbyError(null);
      setCopyNotice(null);
      setFrameError(null);
      setCodeError(null);
    }
    openHostPeer(generateRoomCode(), false);
  };

  const beginGuest = (clean: string, code: string) => {
    myNameRef.current = clean;
    roleRef.current = 'guest';
    lastIntentRef.current = 'guest';
    closePeer();
    leftRef.current = false;
    if (aliveRef.current) {
      setLobbyError(null);
      setCopyNotice(null);
      setCodeError(null);
    }
    setRoomCodeBoth(code);
    updatePhase('guest-connecting');

    const peer = new Peer({ debug: 0 });
    peerRef.current = peer;
    const hostId = hostPeerIdFor(code);
    connectTimerRef.current = window.setTimeout(() => {
      connectTimerRef.current = null;
      if (peerRef.current === peer && phaseRef.current === 'guest-connecting') {
        failToLobby('timeout', LDR_TEXT.timeout);
      }
    }, LDR_CONNECT_TIMEOUT_MS);

    peer.on('open', () => {
      if (peerRef.current !== peer) return;
      const conn = peer.connect(hostId, { reliable: true });
      connRef.current = conn;
      wireConn(conn, 'guest');
      const stream = localStreamRef.current;
      if (stream) {
        const call = peer.call(hostId, stream);
        if (call) {
          callRef.current = call;
          wireCall(call);
        }
      }
    });
    peer.on('connection', (conn) => {
      // Guests never accept incoming connections in this protocol.
      if (peerRef.current !== peer) return;
      try {
        conn.close();
      } catch {
        // Already closed.
      }
    });
    peer.on('call', (call) => {
      // Only the guest places the media call; anything else is ignored.
      if (peerRef.current !== peer) return;
      try {
        call.close();
      } catch {
        // Already closed.
      }
    });
    peer.on('disconnected', () => {
      if (peerRef.current !== peer) return;
      if (phaseRef.current === 'room' || phaseRef.current === 'result') return;
      try {
        if (!peer.destroyed) peer.reconnect();
      } catch {
        // Best-effort reconnect; errors are reported through the error handler.
      }
    });
    peer.on('error', (err) => {
      if (peerRef.current !== peer) return;
      const type = peerErrorType(err);
      if (phaseRef.current === 'room' || phaseRef.current === 'result') {
        if (isNetworkErrorType(type) && aliveRef.current) setNetNotice(LDR_TEXT.brokerTrouble);
        return;
      }
      if (phaseRef.current !== 'guest-connecting') return;
      if (type === 'peer-unavailable') failToLobby('not-found', LDR_TEXT.notFound);
      else if (isNetworkErrorType(type)) failToLobby('offline', LDR_TEXT.offline);
      else failToLobby('generic', LDR_TEXT.generic);
    });
  };

  /* --------------------------------- actions --------------------------------- */
  const requestAction = async (intent: 'host' | 'guest') => {
    if (pendingRef.current) return;
    lastIntentRef.current = intent;
    const clean = cleanName(name);
    let bad = false;
    if (!clean) {
      setNameError('Isi dulu nama kamu supaya temanmu tahu siapa yang ada di bilik.');
      bad = true;
    } else {
      setNameError(null);
    }
    if (intent === 'host') {
      if (!frameIdRef.current || !FRAME_MAP[frameIdRef.current]) {
        setFrameError('Pilih frame dulu sebelum membuat bilik.');
        bad = true;
      } else {
        setFrameError(null);
      }
    }
    const code = normalizeRoomCode(codeInput);
    if (intent === 'guest') {
      if (codeInput !== code) setCodeInput(code);
      if (!code) {
        setCodeError('Masukkan kode bilik 6 karakter dari temanmu.');
        bad = true;
      } else if (!isValidRoomCode(code)) {
        setCodeError('Kode bilik terdiri dari 6 karakter pilihan: huruf dan angka, tanpa I, O, 0, dan 1.');
        bad = true;
      } else {
        setCodeError(null);
      }
    }
    if (bad) {
      if (!clean) document.getElementById('ldr-name')?.focus();
      else if (intent === 'host') document.querySelector<HTMLButtonElement>('.frame-pick-empty')?.focus();
      else document.getElementById('ldr-code')?.focus();
      return;
    }
    setLobbyError(null);
    setCopyNotice(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLobbyError({ kind: 'offline', text: LDR_TEXT.offline });
      return;
    }
    if (!localStreamRef.current) {
      pendingRef.current = true;
      setPending(true);
      let stream: MediaStream | null = null;
      try {
        stream = await ensureCamera();
      } finally {
        pendingRef.current = false;
        if (aliveRef.current) setPending(false);
      }
      if (!stream || !aliveRef.current || phaseRef.current !== 'lobby') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setLobbyError({ kind: 'offline', text: LDR_TEXT.offline });
        return;
      }
    }
    if (phaseRef.current !== 'lobby') return;
    if (intent === 'host') beginHost(clean);
    else beginGuest(clean, code);
  };

  const retryAfterError = () => {
    const intent = lastIntentRef.current;
    setLobbyError(null);
    void requestAction(intent);
  };

  const handleCopy = async (kind: 'link' | 'code') => {
    const code = roomCodeRef.current;
    if (!code) return;
    const value = kind === 'link' ? roomLinkFor(code) : code;
    const ok = await copyText(value);
    if (!aliveRef.current) return;
    if (ok) {
      setCopyNotice({ tone: 'ok', text: kind === 'link' ? 'Tautan bilik disalin.' : 'Kode bilik disalin.' });
      toast.success(kind === 'link' ? 'Tautan bilik disalin' : 'Kode bilik disalin', {
        description: kind === 'link' ? 'Kirim ke temanmu lewat chat.' : 'Enam karakter, tanpa spasi.',
      });
      return;
    }
    const linkEl = document.getElementById('ldr-link') as HTMLInputElement | null;
    if (linkEl) {
      linkEl.focus();
      linkEl.select();
    }
    setCopyNotice({
      tone: 'info',
      text:
        kind === 'link'
          ? 'Peramban memblokir penyalinan otomatis. Tautan sudah dipilih, salin manual dengan Ctrl+C.'
          : `Peramban memblokir penyalinan otomatis. Kode bilik: ${code}.`,
    });
  };

  const startNewRound = () => {
    const conn = connRef.current;
    if (!conn || !conn.open || leftRef.current || phaseRef.current !== 'result') {
      goLobby();
      return;
    }
    sessionIdRef.current += 1;
    sessionRunningRef.current = false;
    clearPoseTimer();
    const total = ldrPosesFor(frameIdRef.current);
    localPhotosRef.current = emptyPhotos(total);
    remotePhotosRef.current = emptyPhotos(total);
    lastPoseRef.current = null;
    if (aliveRef.current) {
      setLocalPhotos(emptyPhotos(total));
      setRemotePhotos(emptyPhotos(total));
      setSessionRunning(false);
      setShoot(null);
      setSessionNote(null);
      setPoseBanner(null);
      setLastPose(null);
      setResultData(null);
      setResultCanvas(null);
      setResultBlob(null);
      setShareSupported(false);
      setComposing(false);
      setComposeError(null);
      setResultStatus(null);
      setBusy(null);
    }
    updatePhase('room');
  };

  const downloadResult = async () => {
    if (busy || !resultCanvas) return;
    const date = resultData?.date ?? new Date();
    const filename = ldrResultFilename(date);
    setBusy('png');
    setResultStatus(null);
    try {
      const target = await requestSaveTarget(filename, 'Gambar WebP HD', EXPORT_IMAGE_MIME, '.webp');
      if (target.kind === 'cancelled') {
        setResultStatus({ tone: 'info', text: 'Penyimpanan dibatalkan. WebP belum disimpan.' });
        return;
      }
      const blob = resultBlob ?? (await canvasToBlob(resultCanvas, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY));
      await saveWithTarget(blob, filename, target);
      setResultStatus({
        tone: 'ok',
        text: `WebP ${target.kind === 'picker' ? 'disimpan' : 'diunduh'} sebagai ${filename} (${resultCanvas.width}×${resultCanvas.height} px · ${Math.round(blob.size / 1024)} KB).`,
      });
      toast.success('Strip LDR tersimpan', { description: `${filename} · ${resultCanvas.width}×${resultCanvas.height} px` });
      celebrate({ origin: { x: 0.3, y: 0.55 }, strong: true });
    } catch (err) {
      setResultStatus({ tone: 'error', text: err instanceof Error ? err.message : 'WebP gagal dibuat. Coba lagi.' });
    } finally {
      if (aliveRef.current) setBusy(null);
    }
  };

  const shareResult = async () => {
    if (busy || !resultBlob) return;
    const date = resultData?.date ?? new Date();
    const filename = ldrResultFilename(date);
    setBusy('share');
    setResultStatus(null);
    try {
      const file = new File([resultBlob], filename, { type: EXPORT_IMAGE_MIME });
      if (!canShareFiles(file)) {
        setShareSupported(false);
        setResultStatus({
          tone: 'info',
          text: 'Peramban ini belum mendukung berbagi berkas langsung. Unduh WebP lalu bagikan dari galeri perangkatmu.',
        });
        return;
      }
      const outcome = await shareFile(file, 'Bilik Foto LDR', 'Hasil Bilik Foto LDR dari Posea.');
      setResultStatus({
        tone: 'ok',
        text: outcome === 'shared' ? 'Menu berbagi selesai dipakai.' : 'Berbagi dibatalkan. Berkas tidak dikirim ke mana pun.',
      });
    } catch (err) {
      setResultStatus({ tone: 'error', text: err instanceof Error ? err.message : 'Berbagi gagal dimulai.' });
    } finally {
      if (aliveRef.current) setBusy(null);
    }
  };

  /* ---------------------------------- effects --------------------------------- */
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      // Unmount cleanup: release every timer, connection and camera track without touching state.
      aliveRef.current = false;
      sessionIdRef.current += 1;
      sessionRunningRef.current = false;
      if (connectTimerRef.current !== null) {
        window.clearTimeout(connectTimerRef.current);
        connectTimerRef.current = null;
      }
      if (poseTimerRef.current !== null) {
        window.clearTimeout(poseTimerRef.current);
        poseTimerRef.current = null;
      }
      const call = callRef.current;
      callRef.current = null;
      if (call) {
        try {
          call.close();
        } catch {
          // Already closed.
        }
      }
      const conn = connRef.current;
      connRef.current = null;
      if (conn) {
        try {
          conn.close();
        } catch {
          // Already closed.
        }
      }
      const peer = peerRef.current;
      peerRef.current = null;
      if (peer) {
        try {
          if (!peer.destroyed) peer.destroy();
        } catch {
          // Already destroyed.
        }
      }
      stopStream(remoteStreamRef.current);
      remoteStreamRef.current = null;
      const ls = localStreamRef.current;
      localStreamRef.current = null;
      stopStream(ls);
    };
  }, []);

  useEffect(() => {
    const sync = () => setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    const el = chatLogRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat, phase]);

  useEffect(() => {
    if (phase !== 'result' || !resultData) return;
    let cancelled = false;
    setComposing(true);
    setComposeError(null);
    setResultCanvas(null);
    setResultBlob(null);
    setShareSupported(false);
    (async () => {
      try {
        const canvas = await composeLdrResult({
          localPhotos: resultData.local,
          remotePhotos: resultData.remote,
          localName: myNameRef.current || 'Kamu',
          remoteName: remoteNameRef.current || remoteName || 'Teman',
          frameId: resultData.frameId,
          date: resultData.date,
        });
        if (cancelled) return;
        setResultCanvas(canvas);
        setComposing(false);
        try {
          const blob = await canvasToBlob(canvas, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
          if (cancelled) return;
          setResultBlob(blob);
          try {
            const probe = new File([blob], ldrResultFilename(resultData.date), { type: EXPORT_IMAGE_MIME });
            setShareSupported(canShareFiles(probe));
          } catch {
            setShareSupported(false);
          }
        } catch {
          if (!cancelled) setResultBlob(null);
        }
      } catch (err) {
        if (cancelled) return;
        setComposing(false);
        setComposeError(err instanceof Error ? err.message : 'Hasil bilik gagal digambar. Coba lagi.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phase, resultData, composeNonce, remoteName]);

  useEffect(() => {
    // The canvas lives in its own empty host so React never owns its children.
    // `resultHostEl` is state (callback ref) because the result section mounts
    // after the exit animation; composing can finish before that host exists.
    const host = resultHostEl;
    if (!host) return;
    if (!resultCanvas) {
      host.replaceChildren();
      return;
    }
    const frameName = resultData ? FRAME_MAP[resolveLdrFrameId(resultData.frameId)].name : 'pilihanmu';
    resultCanvas.className = 'ldr-result-media';
    resultCanvas.setAttribute('role', 'img');
    resultCanvas.setAttribute(
      'aria-label',
      `Hasil Bilik Foto LDR dalam frame ${frameName} berukuran ${resultCanvas.width} kali ${resultCanvas.height} piksel`,
    );
    host.replaceChildren(resultCanvas);
    return () => {
      if (resultCanvas.parentElement === host) host.removeChild(resultCanvas);
    };
  }, [resultCanvas, resultData, resultHostEl]);

  /* ---------------------------------- derived --------------------------------- */
  const link = roomCode ? roomLinkFor(roomCode) : '';
  const myName = cleanName(name);
  const displayName = remoteName ?? 'Teman';
  const statusText =
    phase === 'host-waiting'
      ? 'Menunggu teman…'
      : partnerLeft
        ? LDR_TEXT.left
        : remoteName
          ? `Terhubung dengan ${remoteName}`
          : phase === 'room' || phase === 'result'
            ? 'Terhubung'
            : 'Belum terhubung';
  const canShoot = phase === 'room' && !sessionRunning && !partnerLeft;
  const missingRemote = resultData ? resultData.remote.filter((x) => !x).length : 0;
  const activeFrame = frameId ? FRAME_MAP[frameId] ?? null : null;
  const poseCount = activeFrame ? layoutForFrame(activeFrame).slots.length : LDR_MAX_POSES;
  const resultFrame = resultData ? FRAME_MAP[resolveLdrFrameId(resultData.frameId)] : activeFrame;
  const resultPoseCount = resultData ? resultData.local.length : poseCount;

  /* ----------------------------------- render --------------------------------- */
  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    el.muted = !soundOn;
    if (remoteStream) void el.play().catch(() => undefined);
  }, [soundOn, remoteStream]);

  const isLobby = phase === 'lobby';
  const isWaiting = phase === 'host-connecting' || phase === 'host-waiting' || phase === 'guest-connecting';
  const inRoom = phase === 'room';
  const inResult = phase === 'result';
  const canChat = inRoom && !partnerLeft;
  const pendingLabel = pending ? 'Menyiapkan kamera…' : '';
  const localCollected = localPhotos.filter(Boolean).length;
  const remoteCollected = remotePhotos.filter(Boolean).length;
  const showCount = localPhotos.length;

  const startShootSession = () => {
    if (!canShoot) return;
    if (!lastPoseRef.current) sendPose();
    startSession(myNameRef.current || myName || 'Kamu', true);
  };

  return (
    <div className="ldr-page">
      <Link to="/" className="link-quiet ldr-back">
        <ArrowLeft aria-hidden="true" />
        Kembali ke beranda
      </Link>

      {!inRoom && !inResult && (
        <motion.header
          className="ldr-head"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
        >
          <h1 className="ldr-title">
            Bilik foto <em>LDR</em>
          </h1>
          <p className="ldr-lead">
            Berdua di layar berbeda, satu bilik yang sama. Pilih frame, buat bilik, bagikan kode enam karakter, lalu
            jepret pose bareng lewat panggilan video langsung dari peramban.
          </p>
        </motion.header>
      )}

      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={isLobby ? 'lobby' : inRoom ? 'room' : inResult ? 'result' : 'waiting'}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
      {isLobby && (
        <div className="ldr-lobby-grid">
          <section className="ldr-lobby-card clay" aria-label="Mulai bilik LDR">
            {invited && (
              <div className="ldr-invite" role="status">
                <Heart aria-hidden="true" />
                <p>
                  Temanmu mengundangmu ke bilik <strong className="mono">{inviteCode}</strong>. Isi namamu, lalu pilih
                  gabung bilik.
                </p>
              </div>
            )}

            {!online && (
              <div className="ldr-alert" role="alert">
                <WifiOff aria-hidden="true" />
                <div>
                  <p>{LDR_TEXT.onlineNeeded}</p>
                  <Link to="/setup" className="link-quiet">
                    Buka bilik biasa
                  </Link>
                </div>
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="ldr-name">
                Nama kamu
              </label>
              <input
                id="ldr-name"
                className="input"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                maxLength={LDR_NAME_MAX}
                placeholder="Contoh: Rara"
                autoComplete="given-name"
                aria-invalid={nameError ? 'true' : undefined}
                aria-describedby={nameError ? 'ldr-name-error' : 'ldr-name-hint'}
              />
              <div className="input-meta">
                <span id="ldr-name-hint">Ditampilkan ke temanmu di bilik.</span>
                <span className="mono">
                  {name.length}/{LDR_NAME_MAX}
                </span>
              </div>
              {nameError && (
                <p className="ldr-field-error" id="ldr-name-error" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            {!invited && (
              <FramePickField
                frameId={frameId}
                onChange={(nextFrameId) => {
                  frameIdRef.current = nextFrameId;
                  setFrameId(nextFrameId);
                  setFrameError(null);
                }}
                label="Frame bilik"
                hint="Untuk pembuat bilik. Jumlah pose mengikuti frame yang dipilih. Teman yang bergabung otomatis mengikuti frame ini."
                emptyTitle="Pilih frame dulu"
                emptyHint="Pembuat bilik memilih frame. Teman yang bergabung otomatis mengikuti frame ini."
                dialogTitle="Pilih frame untuk bilik LDR"
                dialogDescription="Setiap frame punya jumlah pose sendiri. Hitung mundur dan hasil akhir mengikuti frame ini."
                error={frameError}
              />
            )}

            <div className="field">
              <label className="field-label" htmlFor="ldr-code">
                Kode bilik
              </label>
              <input
                id="ldr-code"
                className="input ldr-code-input"
                type="text"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(normalizeRoomCode(e.target.value));
                  if (codeError) setCodeError(null);
                }}
                maxLength={LDR_CODE_LENGTH}
                placeholder="Contoh: K7M2QX"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={codeError ? 'true' : undefined}
                aria-describedby={codeError ? 'ldr-code-error' : 'ldr-code-hint'}
              />
              <div className="input-meta">
                <span id="ldr-code-hint">6 karakter dari temanmu, tanpa I, O, 0, dan 1.</span>
                <span className="mono">
                  {codeInput.length}/{LDR_CODE_LENGTH}
                </span>
              </div>
              {codeError && (
                <p className="ldr-field-error" id="ldr-code-error" role="alert">
                  {codeError}
                </p>
              )}
            </div>

            <div className="ldr-lobby-actions">
              {invited ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg ldr-submit"
                    onClick={() => void requestAction('guest')}
                    disabled={pending || !online}
                  >
                    {pending ? (
                      <>
                        <span className="spinner" aria-hidden="true" />
                        {pendingLabel}
                      </>
                    ) : (
                      <>
                        <LogIn aria-hidden="true" />
                        Gabung bilik
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void requestAction('host')}
                    disabled={pending || !online}
                  >
                    <Plus aria-hidden="true" />
                    Buat bilik baru
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg ldr-submit"
                    onClick={() => void requestAction('host')}
                    disabled={pending || !online}
                  >
                    {pending ? (
                      <>
                        <span className="spinner" aria-hidden="true" />
                        {pendingLabel}
                      </>
                    ) : (
                      <>
                        <Plus aria-hidden="true" />
                        Buat bilik
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void requestAction('guest')}
                    disabled={pending || !online}
                  >
                    <LogIn aria-hidden="true" />
                    Gabung bilik
                  </button>
                </>
              )}
            </div>

            {pending && (
              <p className="status-note ldr-note" role="status">
                <span className="spinner" aria-hidden="true" />
                Menyiapkan kamera dan mikrofon…
              </p>
            )}

            {cameraState === 'error' && cameraError && (
              <div className="status-note is-error ldr-note" role="alert">
                <Info aria-hidden="true" />
                <span>{cameraError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void ensureCamera()}
                  disabled={pending}
                >
                  <RefreshCw aria-hidden="true" />
                  Coba lagi
                </button>
              </div>
            )}

            {cameraState === 'live' && !lobbyError && !pending && (
              <p className="status-note is-ok ldr-note" role="status">
                <Check aria-hidden="true" />
                Kamera siap. Bilik baru terbuka setelah kamu menekan salah satu tombol di atas.
              </p>
            )}

            {lobbyError && (
              <div className="ldr-error" role="alert">
                <Info aria-hidden="true" />
                <div className="ldr-error-body">
                  <p>{lobbyError.text}</p>
                  <div className="ldr-error-actions">
                    {lobbyError.kind !== 'not-found' && lobbyError.kind !== 'full' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={retryAfterError}
                        disabled={pending || !online}
                      >
                        <RefreshCw aria-hidden="true" />
                        Coba lagi
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => {
                        setLobbyError(null);
                        const id = lobbyError.kind === 'not-found' || lobbyError.kind === 'full' ? 'ldr-code' : 'ldr-name';
                        document.getElementById(id)?.focus();
                      }}
                    >
                      {lobbyError.kind === 'not-found' || lobbyError.kind === 'full' ? 'Ubah kode bilik' : 'Periksa isian'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="ldr-privacy">
              <Lock aria-hidden="true" />
              Kamera dan mikrofon hanya menyala untuk bilik ini. Tidak ada foto yang dikirim ke server Posea.
            </p>
          </section>

          <aside className="ldr-how" aria-label="Cara kerja bilik LDR">
            <h2>Satu bilik, dua layar</h2>
            <ol className="ldr-steps">
              <li>
                <span className="ldr-step-no mono">01</span>
                <div>
                  <h3>Pilih frame, buat bilik</h3>
                  <p>
                    Tentukan frame dulu, isi namamu, lalu izinkan kamera dan mikrofon. Posea membuat kode enam karakter
                    untuk bilikmu.
                  </p>
                </div>
              </li>
              <li>
                <span className="ldr-step-no mono">02</span>
                <div>
                  <h3>Bagikan kode atau tautan</h3>
                  <p>Temanmu membuka tautan itu, atau mengetik kodenya di kolom kode bilik. Bilik hanya untuk dua orang.</p>
                </div>
              </li>
              <li>
                <span className="ldr-step-no mono">03</span>
                <div>
                  <h3>Jepret pose bareng sesuai frame</h3>
                  <p>
                    Jumlah pose mengikuti frame pilihanmu. Hitung mundur berjalan serentak di kedua layar, lalu hasil
                    tersusun dalam frame yang sama.
                  </p>
                </div>
              </li>
            </ol>
            <p className="ldr-how-foot">
              <Info aria-hidden="true" />
              Bilik LDR butuh internet dan koneksi langsung antarponsel. Untuk bertukar foto tanpa panggilan langsung, pakai{' '}
              <Link to="/bareng" className="link-quiet">
                Bilik Bareng
              </Link>
              .
            </p>
          </aside>
        </div>
      )}

      {isWaiting &&
        (phase === 'guest-connecting' ? (
          <section className="ldr-wait-card clay" aria-label="Menyambung ke bilik">
            <span className="spinner ldr-wait-spinner" aria-hidden="true" />
            <h2>Menyambung ke bilik…</h2>
            <p className="ldr-wait-lead">
              Mencari bilik <strong className="mono ldr-inline-code">{roomCode ?? codeInput}</strong>. Pastikan temanmu masih
              membuka halaman biliknya.
            </p>
            <div className="ldr-wait-actions">
              <button type="button" className="btn btn-secondary" onClick={goLobby}>
                <ArrowLeft aria-hidden="true" />
                Batalkan
              </button>
            </div>
          </section>
        ) : (
          <section className="ldr-wait-card clay" aria-label="Undang teman ke bilik">
            <div className="ldr-wait-preview">
              <video
                ref={localVideoCb}
                className="ldr-video ldr-video-local"
                autoPlay
                playsInline
                muted
                aria-label="Pratinjau kamera kamu"
              />
              <span className="ldr-tag">Kamu</span>
            </div>
            <div className="ldr-wait-body">
              {phase === 'host-connecting' ? (
                <>
                  <span className="spinner ldr-wait-spinner" aria-hidden="true" />
                  <h2>Membuka bilik…</h2>
                  <p className="ldr-wait-lead">Menyiapkan kode dan kanal langsung. Ini biasanya hanya sebentar.</p>
                </>
              ) : (
                <>
                  <h2>Bagikan kode ini ke temanmu</h2>
                  <p className="ldr-wait-lead">Minta temanmu membuka tautan di bawah, atau mengetik kode ini di halaman Bilik LDR.</p>
                </>
              )}

              {activeFrame && (
                <p className="ldr-wait-frame">
                  <span>Frame pilihanmu</span>
                  <strong>{activeFrame.name}</strong>
                  <span className="mono">{poseCount} pose</span>
                </p>
              )}

              <div className="ldr-code-wrap">
                <span className="ldr-code-label">Kode bilik</span>
                <strong className="ldr-code" aria-label={`Kode bilik ${roomCode ?? ''}`}>
                  {roomCode ?? '······'}
                </strong>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="ldr-link">
                  Tautan undangan
                </label>
                <input
                  id="ldr-link"
                  className="input ldr-link-input"
                  type="text"
                  readOnly
                  value={link}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>

              <div className="ldr-copy-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleCopy('link')}
                  disabled={!roomCode}
                >
                  <Link2 aria-hidden="true" />
                  Salin tautan
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void handleCopy('code')}
                  disabled={!roomCode}
                >
                  <Copy aria-hidden="true" />
                  Salin kode
                </button>
              </div>

              {copyNotice && (
                <p className={`status-note ldr-note is-${copyNotice.tone === 'ok' ? 'ok' : 'info'}`} role="status">
                  {copyNotice.tone === 'ok' ? <Check aria-hidden="true" /> : <Info aria-hidden="true" />}
                  <span>{copyNotice.text}</span>
                </p>
              )}

              {phase === 'host-waiting' && (
                <p className="ldr-waiting-line" role="status">
                  <span className="ldr-dot is-pulsing" aria-hidden="true" />
                  Menunggu temanmu bergabung…
                </p>
              )}

              <div className="ldr-wait-actions">
                <button type="button" className="btn btn-quiet" onClick={goLobby}>
                  <LogOut aria-hidden="true" />
                  Tutup bilik
                </button>
              </div>
            </div>
          </section>
        ))}

      {inRoom && (
        <section className="ldr-room" aria-label="Bilik foto LDR">
          <div className="ldr-room-bar">
            <div className="ldr-status" role="status" aria-live="polite">
              <span className={`ldr-dot${remoteStream && !partnerLeft ? ' is-live' : ''}`} aria-hidden="true" />
              <span>{statusText}</span>
            </div>
            <div className="ldr-room-meta">
              {roomCode && <span className="ldr-room-code mono">{roomCode}</span>}
              <button type="button" className="btn btn-quiet btn-sm" onClick={goLobby}>
                <LogOut aria-hidden="true" />
                Tutup bilik
              </button>
            </div>
          </div>

          {!online && (
            <div className="ldr-alert" role="alert">
              <WifiOff aria-hidden="true" />
              <p>{LDR_TEXT.roomOffline}</p>
            </div>
          )}

          {netNotice && (
            <div className="ldr-alert" role="status">
              <Info aria-hidden="true" />
              <p>{netNotice}</p>
            </div>
          )}

          {partnerLeft && (
            <div className="ldr-left-panel clay" role="alert">
              <UserX aria-hidden="true" />
              <div className="ldr-left-body">
                <h2>{LDR_TEXT.left}</h2>
                <p>Panggilan sudah ditutup. Kamu bisa membuat bilik baru untuk mengundang temanmu lagi.</p>
              </div>
              <button type="button" className="btn btn-primary" onClick={goLobby}>
                <ArrowLeft aria-hidden="true" />
                Kembali ke lobi
              </button>
            </div>
          )}

          <div className="ldr-room-grid">
            <div className="ldr-stage-col">
              <div className="ldr-stage-card clay">
                <div className="ldr-stage on-dark">
                  <div className="ldr-tile ldr-tile-local">
                    <video
                      ref={localVideoCb}
                      className="ldr-video ldr-video-local"
                      autoPlay
                      playsInline
                      muted
                      aria-label={`Video kamera ${myName || 'kamu'}`}
                    />
                    {!camOn && (
                      <div className="ldr-tile-off">
                        <CameraOff aria-hidden="true" />
                        <span>Kamera mati</span>
                      </div>
                    )}
                    {shoot && (
                      <div className={`ldr-countdown is-${shoot.phase}`} role="status" aria-live="assertive">
                        {shoot.phase === 'count' ? (
                          <>
                            <span className="ldr-count-num">{shoot.count}</span>
                            <span className="ldr-count-label">
                              Pose {shoot.index + 1} dari {shoot.total}
                            </span>
                            {shoot.hint && <span className="ldr-count-hint">{shoot.hint}</span>}
                          </>
                        ) : shoot.phase === 'flash' ? (
                          <>
                            <span className="ldr-count-flash">Cekrek!</span>
                            <span className="ldr-count-label">
                              Pose {shoot.index + 1} dari {shoot.total} tersimpan
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="ldr-count-next">Siap-siap…</span>
                            <span className="ldr-count-label">
                              Pose {shoot.index + 1} dari {shoot.total} selesai
                            </span>
                          </>
                        )}
                      </div>
                    )}
                    <span className="ldr-tag">
                      Kamu{myName ? ` · ${myName}` : ''}
                      {!micOn && <MicOff aria-label="Mikrofon mati" />}
                    </span>
                  </div>

                  <div className="ldr-tile ldr-tile-remote">
                    <video
                      ref={remoteVideoCb}
                      className="ldr-video ldr-video-remote"
                      autoPlay
                      playsInline
                      muted={!soundOn}
                      aria-label={`Video kamera ${displayName}`}
                    />
                    {!remoteStream && (
                      <div className="ldr-tile-wait">
                        <span className="ldr-wait-ring" aria-hidden="true" />
                        <span>Menunggu video {displayName}…</span>
                      </div>
                    )}
                    <span className="ldr-tag">
                      {displayName}
                      {!soundOn && <VolumeX aria-label="Suara mati" />}
                    </span>
                  </div>

                  {poseBanner && (
                    <div key={poseBanner.key} className="ldr-pose-banner" role="status" aria-live="polite">
                      <Sparkles aria-hidden="true" />
                      <div>
                        <strong>{poseBanner.text}</strong>
                        <span>{poseBanner.mine ? 'Pose darimu' : `Pose dari ${poseBanner.by}`}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="ldr-controls" role="group" aria-label="Kontrol panggilan">
                  <button type="button" className="chip ldr-ctrl" aria-pressed={micOn} onClick={toggleMic}>
                    {micOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
                    <span>Mikrofon</span>
                  </button>
                  <button type="button" className="chip ldr-ctrl" aria-pressed={camOn} onClick={toggleCam}>
                    {camOn ? <Video aria-hidden="true" /> : <VideoOff aria-hidden="true" />}
                    <span>Kamera</span>
                  </button>
                  <button type="button" className="chip ldr-ctrl" aria-pressed={mirror} onClick={toggleMirror}>
                    <FlipHorizontal2 aria-hidden="true" />
                    <span>Cermin</span>
                  </button>
                  <button type="button" className="chip ldr-ctrl" aria-pressed={soundOn} onClick={() => setSoundOn((v) => !v)}>
                    {soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
                    <span>Suara</span>
                  </button>
                </div>
              </div>

              <p className="status-note ldr-session-note" role="status" aria-live="polite">
                {sessionRunning ? <span className="spinner" aria-hidden="true" /> : <Info aria-hidden="true" />}
                <span>
                  {sessionNote ??
                    (lastPose
                      ? `Pose terakhir: ${lastPose}`
                      : `Tekan "Sebutkan pose" untuk ide gaya, lalu mulai jepret ${poseCount} pose bersama.`)}
                </span>
              </p>
            </div>

            <aside className="ldr-side">
              <div className="ldr-panel clay-sm">
                <div className="ldr-panel-head">
                  <h2>Pose &amp; jepret</h2>
                  <p>
                    {activeFrame ? `Frame ${activeFrame.name} · ${poseCount} pose. ` : ''}
                    Hitung mundur dan lampu kilat berjalan bersamaan di kedua perangkat.
                  </p>
                </div>
                <div className="ldr-pose-actions">
                  <button type="button" className="btn btn-secondary" onClick={sendPose} disabled={!canChat}>
                    <Sparkles aria-hidden="true" />
                    Sebutkan pose
                  </button>
                  <button type="button" className="btn btn-primary" onClick={startShootSession} disabled={!canShoot}>
                    <Camera aria-hidden="true" />
                    {sessionRunning ? 'Sesi berjalan…' : `Mulai jepret ${poseCount} pose`}
                  </button>
                </div>

                {sessionRunning && (
                  <div className="ldr-shoot-live">
                    <span className="ldr-shoot-status" role="status" aria-live="polite">
                      <span className="spinner" aria-hidden="true" />
                      {sessionNote ?? 'Mengambil pose…'}
                    </span>
                    <button type="button" className="btn btn-quiet btn-sm" onClick={cancelSession}>
                      Batalkan sesi
                    </button>
                  </div>
                )}

                <div className="ldr-progress" aria-label="Foto yang sudah terkumpul">
                  <div className="ldr-progress-row">
                    <span className="ldr-progress-label">Kamu</span>
                    <div className="ldr-progress-dots">
                      {localPhotos.map((src, i) => (
                        <span key={i} className={`ldr-progress-cell${src ? ' is-on' : ''}`}>
                          {src ? <img src={src} alt={`Pose ${i + 1} kamu`} /> : <span className="mono">{i + 1}</span>}
                        </span>
                      ))}
                    </div>
                    <span className="ldr-progress-count mono">
                      {localCollected}/{showCount}
                    </span>
                  </div>
                  <div className="ldr-progress-row">
                    <span className="ldr-progress-label">{displayName}</span>
                    <div className="ldr-progress-dots">
                      {remotePhotos.map((src, i) => (
                        <span key={i} className={`ldr-progress-cell${src ? ' is-on' : ''}`}>
                          {src ? <img src={src} alt={`Pose ${i + 1} ${displayName}`} /> : <span className="mono">{i + 1}</span>}
                        </span>
                      ))}
                    </div>
                    <span className="ldr-progress-count mono">
                      {remoteCollected}/{showCount}
                    </span>
                  </div>
                </div>
              </div>

              <div className="ldr-panel clay-sm ldr-chat-panel">
                <div className="ldr-panel-head">
                  <h2>Obrolan bilik</h2>
                  <p>Sapa temanmu atau atur pose lewat pesan singkat.</p>
                </div>
                <div className="ldr-chat-log" ref={chatLogRef} role="log" aria-live="polite" aria-label="Obrolan bilik">
                  {chat.length === 0 ? (
                    <p className="ldr-chat-empty">Belum ada obrolan. Tulis pesan pertama untuk memecah suasana.</p>
                  ) : (
                    <ul className="ldr-chat-list">
                      {chat.map((item) => (
                        <li key={item.id} className={`ldr-chat-item${item.mine ? ' is-mine' : ''}`}>
                          <div className="ldr-chat-meta-row">
                            <span className="ldr-chat-by">{item.mine ? 'Kamu' : item.by}</span>
                            <span className="ldr-chat-time mono">{formatClock(item.ts)}</span>
                          </div>
                          <p className="ldr-chat-text">{item.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <form className="ldr-chat-form" onSubmit={sendChat}>
                  <label className="sr-only" htmlFor="ldr-chat-input">
                    Tulis pesan
                  </label>
                  <input
                    id="ldr-chat-input"
                    className="input ldr-chat-input"
                    type="text"
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    maxLength={LDR_CHAT_MAX}
                    placeholder={partnerLeft ? 'Temanmu sudah keluar dari bilik' : 'Tulis pesan…'}
                    autoComplete="off"
                    disabled={partnerLeft}
                  />
                  <button type="submit" className="btn btn-primary ldr-send" disabled={!canChat || !chatDraft.trim()}>
                    <Send aria-hidden="true" />
                    <span>Kirim</span>
                  </button>
                </form>
                <div className="ldr-chat-foot">
                  <span className="mono">
                    {chatDraft.length}/{LDR_CHAT_MAX}
                  </span>
                  <span>Pesan mengalir langsung, tidak disimpan.</span>
                </div>
              </div>
            </aside>
          </div>
        </section>
      )}

      {inResult && (
        <section className="ldr-result" aria-label="Hasil bilik foto LDR">
          {partnerLeft && (
            <div className="ldr-alert ldr-left-note" role="status">
              <UserX aria-hidden="true" />
              <p>{LDR_TEXT.left} Hasil yang sudah tersusun tetap bisa diunduh atau dibagikan.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={goLobby}>
                <ArrowLeft aria-hidden="true" />
                Kembali ke lobi
              </button>
            </div>
          )}

          <div className="ldr-result-grid">
            <div className="ldr-result-stage clay">
              <div className="ldr-result-host">
                <div className="ldr-result-canvas" ref={setResultHostEl} />
                {composing && (
                  <div className="ldr-result-loading" role="status">
                    <span className="spinner" aria-hidden="true" />
                    <span>Menyusun hasil…</span>
                  </div>
                )}
              </div>
              {!composing && !resultCanvas && composeError && (
                <div className="ldr-result-error" role="alert">
                  <Info aria-hidden="true" />
                  <p>{composeError}</p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setComposeNonce((n) => n + 1)}
                  >
                    <RefreshCw aria-hidden="true" />
                    Coba lagi
                  </button>
                </div>
              )}
            </div>

            <aside className="ldr-result-side">
              <div className="ldr-result-card clay-sm">
                <h2>Hasil bilik</h2>
                <p className="ldr-result-lead">
                  Pose {myName || 'Kamu'} dan {displayName} disusun dalam frame {resultFrame?.name ?? 'pilihanmu'} jadi
                  satu lembar{' '}
                  {resultCanvas ? `${resultCanvas.width}×${resultCanvas.height} px` : 'gambar siap simpan'}. Unduh atau
                  bagikan sebelum menutup bilik.
                </p>

                {resultFrame && (
                  <div className="ldr-result-frame">
                    <span className="field-label">Frame</span>
                    <strong>{resultFrame.name}</strong>
                    <span className="mono">{resultPoseCount} pose</span>
                  </div>
                )}

                <div className="ldr-result-pair" aria-label="Ringkasan pose">
                  {(['local', 'remote'] as const).map((who) => {
                    const list = who === 'local' ? resultData?.local ?? [] : resultData?.remote ?? [];
                    const label = who === 'local' ? myName || 'Kamu' : displayName;
                    return (
                      <div key={who} className="ldr-result-pair-row">
                        <span className="ldr-progress-label">{label}</span>
                        <div className="ldr-progress-dots">
                          {list.map((src, i) => (
                            <span key={i} className={`ldr-progress-cell${src ? ' is-on' : ''}`}>
                              {src ? <img src={src} alt={`Pose ${i + 1} ${label}`} /> : <span className="mono">{i + 1}</span>}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {missingRemote > 0 && (
                  <p className="status-note ldr-note" role="status">
                    <Info aria-hidden="true" />
                    <span>
                      {missingRemote} foto dari {displayName} belum sampai. Hasil tetap disusun dengan bingkai kosong di posisi
                      itu.
                    </span>
                  </p>
                )}

                {composeError && !resultCanvas && (
                  <p className="status-note is-error ldr-note" role="status">
                    <Info aria-hidden="true" />
                    <span>{composeError}</span>
                  </p>
                )}

                {resultStatus && (
                  <p className={`status-note ldr-note is-${resultStatus.tone}`} role="status" aria-live="polite">
                    {resultStatus.tone === 'ok' ? <Check aria-hidden="true" /> : <Info aria-hidden="true" />}
                    <span>{resultStatus.text}</span>
                  </p>
                )}

                <div className="ldr-result-actions">
                  <motion.button
                    type="button"
                    className="btn btn-primary ldr-result-main"
                    onClick={() => void downloadResult()}
                    disabled={busy !== null || composing || !resultCanvas}
                    whileHover={busy === null && !composing && resultCanvas ? { y: -2 } : undefined}
                    whileTap={busy === null && !composing && resultCanvas ? { y: 1, scale: 0.985 } : undefined}
                    transition={springSnappy}
                  >
                    {busy === 'png' ? <span className="spinner" aria-hidden="true" /> : <Download aria-hidden="true" />}
                    {busy === 'png' ? 'Menyimpan…' : 'Unduh WebP'}
                  </motion.button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void shareResult()}
                    disabled={busy !== null || composing || !resultBlob}
                  >
                    {busy === 'share' ? <span className="spinner" aria-hidden="true" /> : <Share2 aria-hidden="true" />}
                    {busy === 'share' ? 'Membagikan…' : 'Bagikan'}
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={startNewRound} disabled={busy !== null}>
                    <RefreshCw aria-hidden="true" />
                    Mulai sesi baru
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={goLobby} disabled={busy !== null}>
                    <LogOut aria-hidden="true" />
                    Tutup bilik
                  </button>
                </div>

                {!composing && resultBlob && !shareSupported && (
                  <p className="field-hint ldr-share-hint">
                    Berbagi berkas belum didukung peramban ini. Unduh WebP lalu bagikan dari galeri perangkatmu.
                  </p>
                )}
              </div>
            </aside>
          </div>
        </section>
      )}
      </motion.div>
      </AnimatePresence>
    </div>
  );
}
