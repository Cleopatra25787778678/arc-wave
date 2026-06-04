"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useState, useEffect } from "react";
import { parseEther, formatEther } from "viem";

const ABI = [
  { inputs: [{ name: "name", type: "string" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "category", type: "string" }, { name: "price", type: "uint256" }], name: "list", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "listingId", type: "uint256" }], name: "buy", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "listingId", type: "uint256" }], name: "cancel", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "offset", type: "uint256" }, { name: "limit", type: "uint256" }], name: "getOpen", outputs: [{ components: [{ name: "seller", type: "address" }, { name: "buyer", type: "address" }, { name: "name", type: "string" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "category", type: "string" }, { name: "price", type: "uint256" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }, { name: "soldAt", type: "uint256" }], type: "tuple[]" }, { type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "getMyListings", outputs: [{ components: [{ name: "seller", type: "address" }, { name: "buyer", type: "address" }, { name: "name", type: "string" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "category", type: "string" }, { name: "price", type: "uint256" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }, { name: "soldAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalListings", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalSold", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const EMOJIS = ["🛠️", "🎨", "💻", "📚", "🎮", "🎵", "🌿", "🏠", "👗", "🍕", "⚡", "🔮"];
const CATEGORIES = ["Digital", "Services", "Art", "Gaming", "Music", "Education", "Other"];
const STATUS_LABELS = ["Open", "Sold", "Cancelled"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"shop" | "sell" | "mine">("shop");
  const [name, setName] = useState(""); const [desc, setDesc] = useState("");
  const [emoji, setEmoji] = useState("🛠️"); const [cat, setCat] = useState("Digital"); const [price, setPrice] = useState("");

  const { data: total, refetch: refetchTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalListings" });
  const { data: sold } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalSold" });
  const { data: openData, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getOpen", args: [BigInt(0), BigInt(12)] });
  const { data: mine, refetch: refetchMine } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyListings", args: address ? [address] : undefined, query: { enabled: !!address } });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => { if (isSuccess) { refetch(); refetchTotal(); refetchMine(); setName(""); setDesc(""); setPrice(""); setTab("shop"); } }, [isSuccess]);

  const listings = openData?.[0] ?? [];
  const fmt = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🛒</span>
          <span className="font-bold text-lg">Arc Market</span>
          <div className="flex gap-2">
            <span className="text-xs bg-green-500/20 text-green-400 border border-green-500/30 px-2 py-0.5 rounded-full">{listings.length} open</span>
            <span className="text-xs bg-gray-700 text-gray-400 px-2 py-0.5 rounded-full">{sold?.toString() ?? "0"} sold</span>
          </div>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-green-300 to-emerald-500 bg-clip-text text-transparent">P2P Marketplace 🛒</h1>
          <p className="text-gray-400">Buy and sell anything. Instant USDC payments. Zero middlemen.</p>
        </div>

        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-2xl p-1">
          {(["shop", "sell", "mine"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-green-600 text-white" : "text-gray-500 hover:text-gray-300"}`}>
              {t === "shop" ? "🛍️ Shop" : t === "sell" ? "➕ Sell" : `📦 My Listings (${mine?.length ?? 0})`}
            </button>
          ))}
        </div>

        {tab === "sell" && isConnected && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="flex gap-2 flex-wrap">{EMOJIS.map(e => <button key={e} onClick={() => setEmoji(e)} className={`text-2xl p-2 rounded-xl ${emoji === e ? "bg-green-500/30 ring-2 ring-green-500 scale-110" : "hover:bg-gray-800"}`}>{e}</button>)}</div>
            <div className="flex gap-2 flex-wrap">{CATEGORIES.map(c => <button key={c} onClick={() => setCat(c)} className={`text-xs px-3 py-1.5 rounded-full border transition-all ${cat === c ? "bg-green-600 border-green-600 text-white" : "border-gray-700 text-gray-400 hover:border-green-500"}`}>{c}</button>)}</div>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Item name..." maxLength={80} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-green-500" />
            <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="Description..." maxLength={300} rows={2} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-green-500 resize-none" />
            <div>
              <label className="text-gray-500 text-xs mb-1 block">Price (USDC)</label>
              <input value={price} onChange={e => setPrice(e.target.value)} type="number" step="0.001" min="0.001" className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-green-500" />
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "list", args: [name, desc, emoji, cat, parseEther(price || "0")] })} disabled={!name || !price || isPending} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 hover:opacity-90 disabled:opacity-40">
              {isPending ? "Listing..." : "🛒 List for Sale"}
            </button>
          </div>
        )}
        {tab === "sell" && !isConnected && <p className="text-center text-gray-500 py-8">Connect wallet to sell</p>}

        {tab === "mine" && (
          <div className="space-y-3">
            {mine && mine.length > 0 ? mine.slice().reverse().map((item, i) => (
              <div key={i} className={`bg-gray-900 rounded-2xl p-4 border ${item.status === 1 ? "border-green-500/30" : item.status === 2 ? "border-gray-700 opacity-50" : "border-gray-800"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex gap-3 items-center">
                    <span className="text-3xl">{item.emoji}</span>
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-gray-500">{item.category} · {STATUS_LABELS[item.status]}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-400">{formatEther(item.price)} USDC</p>
                    {item.status === 0 && (
                      <button onClick={() => { const id = (mine.length - 1 - i); writeContract({ address: ADDR, abi: ABI, functionName: "cancel", args: [BigInt(id)] }); }} disabled={isPending} className="text-xs text-red-400 hover:underline mt-1">Cancel</button>
                    )}
                    {item.status === 1 && <p className="text-xs text-green-400">Sold to {fmt(item.buyer)}</p>}
                  </div>
                </div>
              </div>
            )) : <p className="text-center text-gray-600 py-12">Nothing listed yet.</p>}
          </div>
        )}

        {tab === "shop" && (
          <div className="grid grid-cols-2 gap-4">
            {listings.length > 0 ? listings.map((item, i) => (
              <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3 hover:border-green-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-4xl">{item.emoji}</span>
                  <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">{item.category}</span>
                </div>
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-gray-500 text-xs mt-0.5 line-clamp-2">{item.description}</p>
                  <p className="text-gray-600 text-xs mt-1">by {fmt(item.seller)}</p>
                </div>
                <div className="flex items-center justify-between">
                  <p className="font-bold text-green-400 text-lg">{formatEther(item.price)} USDC</p>
                  {isConnected && item.seller.toLowerCase() !== address?.toLowerCase() ? (
                    <button onClick={() => { const realId = Number(total ?? 0) - 1 - i; writeContract({ address: ADDR, abi: ABI, functionName: "buy", args: [BigInt(realId)], value: item.price }); }} disabled={isPending} className="px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-40 text-sm font-bold">Buy</button>
                  ) : <span className="text-xs text-gray-600">Your listing</span>}
                </div>
              </div>
            )) : <p className="col-span-2 text-center text-gray-600 py-12">No items for sale. List something!</p>}
          </div>
        )}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-sm">
        Built on Arc Network · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">Contract</a>
      </footer>
    </div>
  );
}
