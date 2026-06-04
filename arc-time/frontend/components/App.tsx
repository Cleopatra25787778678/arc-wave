"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useState, useEffect } from "react";
import { parseEther, formatEther } from "viem";

const ABI = [
  { inputs: [{ name: "recipient", type: "address" }, { name: "unlockTime", type: "uint256" }, { name: "message", type: "string" }, { name: "emoji", type: "string" }], name: "lock", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "lockId", type: "uint256" }], name: "claim", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "getSent", outputs: [{ components: [{ name: "sender", type: "address" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "unlockTime", type: "uint256" }, { name: "message", type: "string" }, { name: "emoji", type: "string" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "getReceived", outputs: [{ components: [{ name: "sender", type: "address" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "unlockTime", type: "uint256" }, { name: "message", type: "string" }, { name: "emoji", type: "string" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "count", type: "uint256" }], name: "getRecent", outputs: [{ components: [{ name: "sender", type: "address" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "unlockTime", type: "uint256" }, { name: "message", type: "string" }, { name: "emoji", type: "string" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalLocks", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const EMOJIS = ["⏰", "🎁", "💌", "🔐", "💎", "🌟", "🎂", "🏆", "❤️", "🚀"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"received" | "send" | "sent">("received");
  const [recipient, setRecipient] = useState(""); const [amount, setAmount] = useState(""); const [msg, setMsg] = useState(""); const [emoji, setEmoji] = useState("⏰");
  const [unlockDate, setUnlockDate] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const { data: total, refetch: refetchTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalLocks" });
  const { data: received, refetch: refetchReceived } = useReadContract({ address: ADDR, abi: ABI, functionName: "getReceived", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: sent, refetch: refetchSent } = useReadContract({ address: ADDR, abi: ABI, functionName: "getSent", args: address ? [address] : undefined, query: { enabled: !!address } });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => { if (isSuccess) { refetchReceived(); refetchSent(); refetchTotal(); setRecipient(""); setAmount(""); setMsg(""); setUnlockDate(""); setTab("sent"); } }, [isSuccess]);

  const fmt = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
  const formatCountdown = (unlockTime: bigint) => {
    const diff = Number(unlockTime) * 1000 - now;
    if (diff <= 0) return "Unlocked!";
    const d = Math.floor(diff / 86400000); const h = Math.floor((diff % 86400000) / 3600000); const m = Math.floor((diff % 3600000) / 60000);
    return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  };
  const isUnlocked = (ts: bigint) => Number(ts) * 1000 <= now;

  const minDate = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">⏰</span>
          <span className="font-bold text-lg">Arc Time</span>
          <span className="text-xs bg-teal-500/20 text-teal-400 border border-teal-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} locks</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-teal-300 to-cyan-500 bg-clip-text text-transparent">Time-Locked Payments ⏰</h1>
          <p className="text-gray-400">Lock USDC until a future date. Perfect for vesting, gifts, and scheduled payments.</p>
        </div>

        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-2xl p-1">
          {(["received", "send", "sent"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-teal-600 text-white" : "text-gray-500 hover:text-gray-300"}`}>
              {t === "received" ? `🎁 Inbox (${received?.length ?? 0})` : t === "send" ? "✉️ Send" : `📤 Sent (${sent?.length ?? 0})`}
            </button>
          ))}
        </div>

        {tab === "send" && isConnected && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="flex gap-2 flex-wrap">{EMOJIS.map(e => <button key={e} onClick={() => setEmoji(e)} className={`text-2xl p-2 rounded-xl ${emoji === e ? "bg-teal-500/30 ring-2 ring-teal-500 scale-110" : "hover:bg-gray-800"}`}>{e}</button>)}</div>
            <input value={recipient} onChange={e => setRecipient(e.target.value)} placeholder="Recipient address (0x...)" className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-teal-500 font-mono text-sm" />
            <div>
              <label className="text-gray-500 text-xs mb-1 block">Amount (USDC)</label>
              <input value={amount} onChange={e => setAmount(e.target.value)} type="number" step="0.001" min="0.001" className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-teal-500" />
            </div>
            <div>
              <label className="text-gray-500 text-xs mb-1 block">Unlock date & time</label>
              <input value={unlockDate} onChange={e => setUnlockDate(e.target.value)} type="datetime-local" min={minDate} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-teal-500 [color-scheme:dark]" />
            </div>
            <input value={msg} onChange={e => setMsg(e.target.value)} placeholder="Message (optional)" maxLength={200} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-teal-500" />
            {recipient && amount && unlockDate && (
              <div className="bg-gray-800 rounded-2xl p-4 flex items-center gap-3 border border-gray-700">
                <span className="text-4xl">{emoji}</span>
                <div>
                  <p className="font-semibold">{amount} USDC to {fmt(recipient)}</p>
                  <p className="text-teal-400 text-sm">Unlocks: {new Date(unlockDate).toLocaleString()}</p>
                  {msg && <p className="text-gray-500 text-sm italic">"{msg}"</p>}
                </div>
              </div>
            )}
            <button onClick={() => { const ts = Math.floor(new Date(unlockDate).getTime() / 1000); writeContract({ address: ADDR, abi: ABI, functionName: "lock", args: [recipient as `0x${string}`, BigInt(ts), msg, emoji], value: parseEther(amount || "0") }); }} disabled={!recipient || !amount || !unlockDate || isPending} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:opacity-90 disabled:opacity-40">
              {isPending ? "Locking..." : `🔐 Lock ${amount || "0"} USDC`}
            </button>
          </div>
        )}
        {tab === "send" && !isConnected && <p className="text-center text-gray-500 py-8">Connect wallet to send a time-locked payment</p>}

        {tab === "received" && (
          <div className="space-y-4">
            {received && received.length > 0 ? received.map((lock, i) => (
              <div key={i} className={`bg-gray-900 rounded-2xl p-5 border ${lock.claimed ? "border-gray-700 opacity-60" : isUnlocked(lock.unlockTime) ? "border-green-500/50" : "border-teal-500/30"}`}>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-4xl">{lock.emoji}</span>
                  <div className="flex-1">
                    <p className="font-bold text-lg text-teal-400">{formatEther(lock.amount)} USDC</p>
                    <p className="text-gray-500 text-sm">from {fmt(lock.sender)}</p>
                    {lock.message && <p className="text-gray-400 text-sm italic mt-1">"{lock.message}"</p>}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    {lock.claimed ? (
                      <span className="text-gray-500 text-sm">Claimed</span>
                    ) : isUnlocked(lock.unlockTime) ? (
                      <span className="text-green-400 text-sm font-semibold">Ready to claim!</span>
                    ) : (
                      <div>
                        <p className="text-teal-400 text-2xl font-mono font-bold">{formatCountdown(lock.unlockTime)}</p>
                        <p className="text-gray-600 text-xs">until {new Date(Number(lock.unlockTime) * 1000).toLocaleString()}</p>
                      </div>
                    )}
                  </div>
                  {!lock.claimed && isUnlocked(lock.unlockTime) && isConnected && (
                    <button onClick={() => { const realId = Number(total ?? 0) - (received?.length ?? 0) + i; writeContract({ address: ADDR, abi: ABI, functionName: "claim", args: [BigInt(realId)] }); }} disabled={isPending} className="px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-40 font-bold">
                      {isPending ? "..." : "Claim"}
                    </button>
                  )}
                </div>
              </div>
            )) : <p className="text-center text-gray-600 py-12">No time-locked payments received yet.</p>}
          </div>
        )}

        {tab === "sent" && (
          <div className="space-y-3">
            {sent && sent.length > 0 ? sent.map((lock, i) => (
              <div key={i} className={`bg-gray-900 border rounded-2xl p-4 ${lock.claimed ? "border-gray-700 opacity-60" : "border-gray-800"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{lock.emoji}</span>
                    <div>
                      <p className="font-semibold">{formatEther(lock.amount)} USDC to {fmt(lock.recipient)}</p>
                      <p className="text-gray-600 text-xs">Unlocks {new Date(Number(lock.unlockTime) * 1000).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {lock.claimed ? <span className="text-xs text-gray-500">Claimed</span> : isUnlocked(lock.unlockTime) ? <span className="text-xs text-green-400">Unlocked</span> : <span className="text-xs text-teal-400">{formatCountdown(lock.unlockTime)}</span>}
                  </div>
                </div>
              </div>
            )) : <p className="text-center text-gray-600 py-12">You haven't sent any time-locked payments.</p>}
          </div>
        )}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-sm">
        Built on Arc Network · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noopener noreferrer" className="text-teal-400 hover:underline">Contract</a>
      </footer>
    </div>
  );
}
