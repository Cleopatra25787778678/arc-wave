"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useState, useEffect } from "react";
import { parseEther, formatEther } from "viem";

const ABI = [
  { inputs: [{ name: "recipients", type: "address[]" }, { name: "amounts", type: "uint256[]" }, { name: "note", type: "string" }], name: "drop", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "recipients", type: "address[]" }, { name: "note", type: "string" }], name: "dropEqual", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "count", type: "uint256" }], name: "getRecent", outputs: [{ components: [{ name: "sender", type: "address" }, { name: "total", type: "uint256" }, { name: "recipients", type: "uint256" }, { name: "timestamp", type: "uint256" }, { name: "note", type: "string" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "getStats", outputs: [{ name: "sent", type: "uint256" }, { name: "count", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalDrops", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalUSDCSent", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [mode, setMode] = useState<"equal" | "custom">("equal");
  const [rawAddresses, setRawAddresses] = useState("");
  const [equalAmount, setEqualAmount] = useState("");
  const [note, setNote] = useState("");
  const [parsed, setParsed] = useState<{ addr: string; amount: string }[]>([]);
  const [parseError, setParseError] = useState("");

  const { data: totalDrops } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDrops" });
  const { data: totalSent } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalUSDCSent" });
  const { data: recent, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getRecent", args: [BigInt(5)] });
  const { data: myStats } = useReadContract({ address: ADDR, abi: ABI, functionName: "getStats", args: address ? [address] : undefined, query: { enabled: !!address } });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => { if (isSuccess) { refetch(); setRawAddresses(""); setNote(""); setEqualAmount(""); setParsed([]); } }, [isSuccess]);

  const parseInput = (raw: string) => {
    setParseError("");
    const lines = raw.trim().split("\n").filter(l => l.trim());
    if (mode === "equal") {
      const addrs = lines.map(l => l.trim()).filter(l => l.startsWith("0x") && l.length === 42);
      if (addrs.length !== lines.length) { setParseError("Some addresses are invalid"); return; }
      setParsed(addrs.map(a => ({ addr: a, amount: equalAmount })));
    } else {
      const result = lines.map(l => {
        const parts = l.trim().split(/[\s,]+/);
        return { addr: parts[0], amount: parts[1] || "" };
      });
      const invalid = result.filter(r => !r.addr.startsWith("0x") || r.addr.length !== 42 || !r.amount);
      if (invalid.length > 0) { setParseError("Format: 0xAddress  amount  (one per line)"); return; }
      setParsed(result);
    }
  };

  const totalAmount = parsed.reduce((s, p) => s + Number(p.amount || 0), 0);

  const handleDrop = () => {
    if (parsed.length === 0) return;
    const addrs = parsed.map(p => p.addr as `0x${string}`);
    if (mode === "equal") {
      writeContract({ address: ADDR, abi: ABI, functionName: "dropEqual", args: [addrs, note], value: parseEther(String(totalAmount)) });
    } else {
      const amounts = parsed.map(p => parseEther(p.amount));
      writeContract({ address: ADDR, abi: ABI, functionName: "drop", args: [addrs, amounts, note], value: parseEther(String(totalAmount)) });
    }
  };

  const fmt = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
  const fmtDate = (ts: bigint) => new Date(Number(ts) * 1000).toLocaleString();

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🎁</span>
          <span className="font-bold text-lg">Arc Drop</span>
          <span className="text-xs bg-orange-500/20 text-orange-400 border border-orange-500/30 px-2 py-0.5 rounded-full">{totalDrops?.toString() ?? "0"} drops</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-orange-300 to-red-500 bg-clip-text text-transparent">Airdrop Tool 🎁</h1>
          <p className="text-gray-400">Send USDC to up to 200 wallets in one transaction.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 text-center">
            <p className="text-2xl font-bold text-orange-400">{totalDrops?.toString() ?? "0"}</p>
            <p className="text-gray-500 text-sm">Total Drops</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 text-center">
            <p className="text-2xl font-bold text-orange-400">{totalSent ? formatEther(totalSent) : "0"}</p>
            <p className="text-gray-500 text-sm">USDC Sent Total</p>
          </div>
          {isConnected && myStats && <>
            <div className="bg-gray-900 border border-orange-500/20 rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold">{formatEther(myStats[0])}</p>
              <p className="text-gray-500 text-sm">Your USDC Sent</p>
            </div>
            <div className="bg-gray-900 border border-orange-500/20 rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold">{myStats[1].toString()}</p>
              <p className="text-gray-500 text-sm">Your Drops</p>
            </div>
          </>}
        </div>

        {isConnected ? (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="flex gap-2">
              {(["equal", "custom"] as const).map(m => (
                <button key={m} onClick={() => { setMode(m); setParsed([]); }} className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-all ${mode === m ? "bg-orange-600 border-orange-600 text-white" : "border-gray-700 text-gray-400 hover:border-orange-500"}`}>
                  {m === "equal" ? "⚖️ Equal Split" : "🎯 Custom Amounts"}
                </button>
              ))}
            </div>

            {mode === "equal" && (
              <div>
                <label className="text-gray-500 text-xs mb-1 block">Amount per wallet (USDC)</label>
                <input value={equalAmount} onChange={e => setEqualAmount(e.target.value)} type="number" step="0.001" min="0.001" placeholder="0.01" className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-orange-500" />
              </div>
            )}

            <div>
              <label className="text-gray-500 text-xs mb-1 block">
                {mode === "equal" ? "Wallet addresses (one per line)" : "address  amount  (one per line)"}
              </label>
              <textarea value={rawAddresses} onChange={e => setRawAddresses(e.target.value)} placeholder={mode === "equal" ? "0x1234...\n0xabcd...\n0x5678..." : "0x1234...  0.5\n0xabcd...  1.0\n0x5678...  0.25"} rows={6} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-orange-500 text-xs font-mono resize-none" />
              {parseError && <p className="text-red-400 text-xs mt-1">{parseError}</p>}
            </div>

            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Note (optional)" maxLength={100} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-orange-500 text-sm" />

            <button onClick={() => parseInput(rawAddresses)} className="w-full py-2 rounded-xl border border-orange-500 text-orange-400 hover:bg-orange-500/10 text-sm font-semibold">
              Preview Drop
            </button>

            {parsed.length > 0 && (
              <div className="bg-gray-800 rounded-xl p-4 space-y-2 border border-gray-700">
                <p className="text-sm font-semibold">{parsed.length} recipients · <span className="text-orange-400">{totalAmount.toFixed(4)} USDC total</span></p>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {parsed.slice(0, 5).map((p, i) => (
                    <div key={i} className="flex justify-between text-xs text-gray-400 font-mono">
                      <span>{fmt(p.addr)}</span>
                      <span>{p.amount} USDC</span>
                    </div>
                  ))}
                  {parsed.length > 5 && <p className="text-xs text-gray-600">+{parsed.length - 5} more...</p>}
                </div>
                <button onClick={handleDrop} disabled={isPending} className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:opacity-90 disabled:opacity-40 font-bold">
                  {isPending ? "Dropping..." : `🎁 Drop ${totalAmount.toFixed(4)} USDC to ${parsed.length} wallets`}
                </button>
              </div>
            )}
          </div>
        ) : <p className="text-center text-gray-500 py-8 bg-gray-900 rounded-2xl border border-gray-800">Connect wallet to start dropping</p>}

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Recent Drops</h2>
          {recent && recent.length > 0 ? recent.map((d, i) => (
            <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex justify-between items-center">
              <div>
                <p className="text-sm font-semibold text-orange-400">{fmt(d.sender)} dropped</p>
                <p className="text-gray-600 text-xs">{d.note || "No note"} · {fmtDate(d.timestamp)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{formatEther(d.total)} USDC</p>
                <p className="text-gray-600 text-xs">{d.recipients.toString()} recipients</p>
              </div>
            </div>
          )) : <p className="text-center text-gray-600 py-6">No drops yet.</p>}
        </div>
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-sm">
        Built on Arc Network · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:underline">Contract</a>
      </footer>
    </div>
  );
}
