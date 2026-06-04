"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useState, useEffect } from "react";
import { parseEther, formatEther } from "viem";

const ABI = [
  { inputs: [{ name: "amount", type: "uint256" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }], name: "create", outputs: [{ type: "uint256" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "invoiceId", type: "uint256" }], name: "pay", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "getCreated", outputs: [{ components: [{ name: "creator", type: "address" }, { name: "payer", type: "address" }, { name: "amount", type: "uint256" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "paid", type: "bool" }, { name: "createdAt", type: "uint256" }, { name: "paidAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "count", type: "uint256" }], name: "getRecent", outputs: [{ components: [{ name: "creator", type: "address" }, { name: "payer", type: "address" }, { name: "amount", type: "uint256" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "paid", type: "bool" }, { name: "createdAt", type: "uint256" }, { name: "paidAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "id", type: "uint256" }], name: "getInvoice", outputs: [{ components: [{ name: "creator", type: "address" }, { name: "payer", type: "address" }, { name: "amount", type: "uint256" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "paid", type: "bool" }, { name: "createdAt", type: "uint256" }, { name: "paidAt", type: "uint256" }], type: "tuple" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalInvoices", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalPaid", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const EMOJIS = ["📄", "💼", "🛠️", "🎨", "📦", "💡", "🏗️", "🎯", "⚡", "🌐"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"browse" | "create" | "mine">("browse");
  const [amount, setAmount] = useState(""); const [desc, setDesc] = useState(""); const [emoji, setEmoji] = useState("📄");
  const [payId, setPayId] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  const { data: total, refetch: refetchTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalInvoices" });
  const { data: recent, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getRecent", args: [BigInt(10)] });
  const { data: mine, refetch: refetchMine } = useReadContract({ address: ADDR, abi: ABI, functionName: "getCreated", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => { if (isSuccess) { refetch(); refetchTotal(); refetchMine(); setAmount(""); setDesc(""); setTab("mine"); } }, [isSuccess]);

  const fmt = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
  const fmtDate = (ts: bigint) => new Date(Number(ts) * 1000).toLocaleDateString();
  const copyLink = (idx: number) => {
    const totalCount = Number(total ?? 0);
    const realId = totalCount - 1 - idx;
    navigator.clipboard.writeText(`${window.location.origin}?pay=${realId}`);
    setCopied(idx); setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">📄</span>
          <span className="font-bold text-lg">Arc Invoice</span>
          <span className="text-xs bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} invoices</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-blue-300 to-indigo-500 bg-clip-text text-transparent">On-Chain Invoices 📄</h1>
          <p className="text-gray-400">Create payment requests. Share a link. Get paid in USDC.</p>
        </div>

        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-2xl p-1">
          {(["browse", "create", "mine"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-blue-600 text-white" : "text-gray-500 hover:text-gray-300"}`}>
              {t === "browse" ? "🔍 Browse" : t === "create" ? "✏️ Create" : `📋 Mine (${mine?.length ?? 0})`}
            </button>
          ))}
        </div>

        {tab === "create" && isConnected && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="flex gap-2 flex-wrap">{EMOJIS.map(e => <button key={e} onClick={() => setEmoji(e)} className={`text-2xl p-2 rounded-xl transition-all ${emoji === e ? "bg-blue-500/30 ring-2 ring-blue-500 scale-110" : "hover:bg-gray-800"}`}>{e}</button>)}</div>
            <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What is this invoice for?" maxLength={200} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-blue-500" />
            <div>
              <label className="text-gray-500 text-xs mb-1 block">Amount (USDC)</label>
              <input value={amount} onChange={e => setAmount(e.target.value)} type="number" step="0.001" min="0.001" placeholder="0.00" className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-blue-500 text-xl font-bold" />
            </div>
            <div className="bg-gray-800 rounded-2xl p-4 flex items-center gap-3 border border-gray-700">
              <span className="text-4xl">{emoji}</span>
              <div>
                <p className="font-semibold">{desc || "Invoice description"}</p>
                <p className="text-blue-400 font-bold text-lg">{amount || "0"} USDC</p>
              </div>
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [parseEther(amount || "0"), desc, emoji] })} disabled={!desc || !amount || isPending} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed">
              {isPending ? "Creating..." : "📄 Create Invoice"}
            </button>
          </div>
        )}
        {tab === "create" && !isConnected && <p className="text-center text-gray-500 py-8">Connect wallet to create an invoice</p>}

        {tab === "mine" && (
          <div className="space-y-3">
            {mine && mine.length > 0 ? mine.slice().reverse().map((inv, i) => (
              <div key={i} className={`bg-gray-900 rounded-2xl p-4 border ${inv.paid ? "border-green-500/30" : "border-gray-800"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{inv.emoji}</span>
                    <div>
                      <p className="font-semibold">{inv.description}</p>
                      <p className="text-gray-600 text-xs">{fmtDate(inv.createdAt)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-blue-400 text-lg">{formatEther(inv.amount)} USDC</p>
                    {inv.paid ? <p className="text-green-400 text-xs">Paid by {fmt(inv.payer)}</p> : <p className="text-yellow-500 text-xs">Pending</p>}
                  </div>
                </div>
                {!inv.paid && (
                  <button onClick={() => copyLink(mine.length - 1 - i)} className="mt-3 w-full py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-sm text-gray-400 hover:text-white transition-all border border-gray-700">
                    {copied === mine.length - 1 - i ? "✅ Link copied!" : "🔗 Copy payment link"}
                  </button>
                )}
              </div>
            )) : <p className="text-center text-gray-600 py-12">No invoices yet. Create one!</p>}
          </div>
        )}

        {tab === "browse" && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input value={payId} onChange={e => setPayId(e.target.value)} placeholder="Pay invoice by ID..." type="number" min="0" className="flex-1 bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-blue-500 text-sm" />
            </div>
            {recent && recent.length > 0 ? recent.map((inv, i) => (
              <div key={i} className={`bg-gray-900 rounded-2xl p-4 border ${inv.paid ? "border-green-500/20" : "border-gray-800"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{inv.emoji}</span>
                    <div>
                      <p className="font-semibold">{inv.description}</p>
                      <p className="text-gray-600 text-xs">by {fmt(inv.creator)}</p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-bold text-blue-400">{formatEther(inv.amount)} USDC</p>
                    {inv.paid ? (
                      <span className="text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full">Paid</span>
                    ) : isConnected && inv.creator.toLowerCase() !== address?.toLowerCase() ? (
                      <button onClick={() => { const id = Number(total ?? 0) - 1 - i; writeContract({ address: ADDR, abi: ABI, functionName: "pay", args: [BigInt(id)], value: inv.amount }); }} disabled={isPending} className="text-xs bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-3 py-1 rounded-full">Pay</button>
                    ) : <span className="text-xs text-yellow-500">Pending</span>}
                  </div>
                </div>
              </div>
            )) : <p className="text-center text-gray-600 py-12">No invoices yet.</p>}
          </div>
        )}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-sm">
        Built on Arc Network · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">Contract</a>
      </footer>
    </div>
  );
}
