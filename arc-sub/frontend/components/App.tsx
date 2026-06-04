"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useState, useEffect } from "react";
import { parseEther, formatEther } from "viem";

const ABI = [
  { inputs: [{ name: "name", type: "string" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "monthlyFee", type: "uint256" }], name: "createChannel", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "channelId", type: "uint256" }], name: "subscribe", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "channelId", type: "uint256" }, { name: "content", type: "string" }, { name: "emoji", type: "string" }], name: "publish", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "user", type: "address" }, { name: "channelId", type: "uint256" }], name: "isSubscribed", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "channelId", type: "uint256" }, { name: "count", type: "uint256" }], name: "getChannelPosts", outputs: [{ components: [{ name: "channelId", type: "uint256" }, { name: "author", type: "address" }, { name: "content", type: "string" }, { name: "emoji", type: "string" }, { name: "timestamp", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "offset", type: "uint256" }, { name: "limit", type: "uint256" }], name: "getChannels", outputs: [{ components: [{ name: "owner", type: "address" }, { name: "name", type: "string" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "monthlyFee", type: "uint256" }, { name: "subscribers", type: "uint256" }, { name: "totalPosts", type: "uint256" }, { name: "createdAt", type: "uint256" }], type: "tuple[]" }, { type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "getMyChannels", outputs: [{ components: [{ name: "owner", type: "address" }, { name: "name", type: "string" }, { name: "description", type: "string" }, { name: "emoji", type: "string" }, { name: "monthlyFee", type: "uint256" }, { name: "subscribers", type: "uint256" }, { name: "totalPosts", type: "uint256" }, { name: "createdAt", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalChannels", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const EMOJIS = ["📰", "🔥", "💡", "🎙️", "🌐", "🎨", "⚡", "🚀", "💎", "🏗️"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"browse" | "read" | "create">("browse");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [chName, setChName] = useState(""); const [chDesc, setChDesc] = useState(""); const [chEmoji, setChEmoji] = useState("📰"); const [chFee, setChFee] = useState("0");
  const [postContent, setPostContent] = useState(""); const [postEmoji, setPostEmoji] = useState("📝");

  const { data: total, refetch: refetchTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalChannels" });
  const { data: channelData, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getChannels", args: [BigInt(0), BigInt(12)] });
  const { data: mine, refetch: refetchMine } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyChannels", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: posts, refetch: refetchPosts } = useReadContract({ address: ADDR, abi: ABI, functionName: "getChannelPosts", args: selectedId !== null ? [BigInt(selectedId), BigInt(20)] : undefined, query: { enabled: selectedId !== null } });
  const { data: isSub } = useReadContract({ address: ADDR, abi: ABI, functionName: "isSubscribed", args: address && selectedId !== null ? [address, BigInt(selectedId)] : undefined, query: { enabled: !!address && selectedId !== null } });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => { if (isSuccess) { refetch(); refetchTotal(); refetchMine(); refetchPosts(); setChName(""); setChDesc(""); setPostContent(""); } }, [isSuccess]);

  const channels = channelData?.[0] ?? [];
  const fmtTime = (ts: bigint) => new Date(Number(ts) * 1000).toLocaleDateString();

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">📰</span>
          <span className="font-bold text-lg">Arc Sub</span>
          <span className="text-xs bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} channels</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-purple-300 to-violet-500 bg-clip-text text-transparent">On-Chain Subscriptions 📰</h1>
          <p className="text-gray-400">Create channels. Publish content. Earn USDC subscriptions.</p>
        </div>

        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-2xl p-1">
          {(["browse", "read", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-purple-600 text-white" : "text-gray-500 hover:text-gray-300"}`}>
              {t === "browse" ? "🔍 Channels" : t === "read" ? `📖 Read${selectedId !== null ? ` #${selectedId}` : ""}` : "✏️ Create"}
            </button>
          ))}
        </div>

        {tab === "create" && isConnected && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="flex gap-2 flex-wrap">{EMOJIS.map(e => <button key={e} onClick={() => setChEmoji(e)} className={`text-2xl p-2 rounded-xl ${chEmoji === e ? "bg-purple-500/30 ring-2 ring-purple-500 scale-110" : "hover:bg-gray-800"}`}>{e}</button>)}</div>
            <input value={chName} onChange={e => setChName(e.target.value)} placeholder="Channel name" maxLength={50} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-purple-500" />
            <input value={chDesc} onChange={e => setChDesc(e.target.value)} placeholder="Description" maxLength={200} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-purple-500" />
            <div>
              <label className="text-gray-500 text-xs mb-1 block">Monthly Fee (USDC) — set 0 for free</label>
              <input value={chFee} onChange={e => setChFee(e.target.value)} type="number" step="0.001" min="0" className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-purple-500" />
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "createChannel", args: [chName, chDesc, chEmoji, parseEther(chFee || "0")] })} disabled={!chName || isPending} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:opacity-90 disabled:opacity-40">
              {isPending ? "Creating..." : "📰 Create Channel"}
            </button>

            {mine && mine.length > 0 && (
              <div className="pt-4 border-t border-gray-800 space-y-3">
                <p className="text-sm font-semibold text-gray-400">Publish to your channel</p>
                {mine.map((ch, ci) => (
                  <div key={ci} className="bg-gray-800 rounded-xl p-3 space-y-2">
                    <p className="text-sm font-semibold">{ch.emoji} {ch.name}</p>
                    <textarea value={postContent} onChange={e => setPostContent(e.target.value)} placeholder="Write a post..." rows={3} maxLength={1000} className="w-full bg-gray-700 rounded-lg px-3 py-2 outline-none text-sm resize-none border border-gray-600 focus:border-purple-500" />
                    <div className="flex gap-2">
                      <div className="flex gap-1">{["📝","🔥","💡","⚡","🎯"].map(e => <button key={e} onClick={() => setPostEmoji(e)} className={`text-lg p-1 rounded-lg ${postEmoji === e ? "bg-purple-500/30" : "hover:bg-gray-600"}`}>{e}</button>)}</div>
                      <button onClick={() => { const realId = Number(total ?? 0) - mine.length + ci; writeContract({ address: ADDR, abi: ABI, functionName: "publish", args: [BigInt(realId), postContent, postEmoji] }); }} disabled={!postContent || isPending} className="ml-auto px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-sm font-bold">Publish</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === "create" && !isConnected && <p className="text-center text-gray-500 py-8">Connect wallet to create a channel</p>}

        {tab === "browse" && (
          <div className="grid grid-cols-2 gap-4">
            {channels.length > 0 ? channels.map((ch, i) => {
              const totalCount = Number(total ?? 0);
              const realId = totalCount - 1 - i;
              return (
                <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3 hover:border-purple-500/40 cursor-pointer transition-all" onClick={() => { setSelectedId(realId); setTab("read"); }}>
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">{ch.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{ch.name}</p>
                      <p className="text-gray-600 text-xs">{ch.subscribers.toString()} subs · {ch.totalPosts.toString()} posts</p>
                    </div>
                  </div>
                  <p className="text-gray-500 text-xs line-clamp-2">{ch.description}</p>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${ch.monthlyFee > 0n ? "text-purple-400" : "text-green-400"}`}>
                      {ch.monthlyFee > 0n ? `${formatEther(ch.monthlyFee)} USDC/mo` : "Free"}
                    </span>
                    <span className="text-xs text-gray-700">{fmtTime(ch.createdAt)}</span>
                  </div>
                </div>
              );
            }) : <p className="col-span-2 text-center text-gray-600 py-12">No channels yet. Create one!</p>}
          </div>
        )}

        {tab === "read" && selectedId !== null && (
          <div className="space-y-4">
            {channels[Number(total ?? 0) - 1 - selectedId] && (
              <div className="bg-gray-900 border border-purple-500/30 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{channels[0]?.emoji}</span>
                  <div className="flex-1">
                    <p className="font-bold text-lg">{channels[0]?.name}</p>
                    <p className="text-gray-500 text-sm">{channels[0]?.description}</p>
                  </div>
                </div>
                {isConnected && !isSub && (
                  <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "subscribe", args: [BigInt(selectedId)], value: channels[0]?.monthlyFee ?? 0n })} disabled={isPending} className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 font-bold text-sm">
                    {isPending ? "Subscribing..." : channels[0]?.monthlyFee > 0n ? `Subscribe ${formatEther(channels[0].monthlyFee)} USDC/mo` : "Subscribe Free"}
                  </button>
                )}
                {isSub && <p className="text-center text-green-400 text-sm font-semibold">Subscribed</p>}
              </div>
            )}
            <div className="space-y-3">
              {posts && posts.length > 0 ? posts.map((p, i) => (
                <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{p.emoji}</span>
                    <span className="text-gray-600 text-xs">{fmtTime(p.timestamp)}</span>
                  </div>
                  <p className="text-gray-200">{p.content}</p>
                </div>
              )) : <p className="text-center text-gray-600 py-8">No posts yet.</p>}
            </div>
          </div>
        )}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-sm">
        Built on Arc Network · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline">Contract</a>
      </footer>
    </div>
  );
}
