"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useState, useEffect } from "react";
import { parseEther, formatEther } from "viem";

const ABI = [
  { inputs: [{ name: "username", type: "string" }, { name: "bio", type: "string" }, { name: "avatar", type: "string" }], name: "createProfile", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "bio", type: "string" }, { name: "avatar", type: "string" }], name: "updateProfile", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "content", type: "string" }, { name: "emoji", type: "string" }], name: "post", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "postId", type: "uint256" }], name: "like", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "follow", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "unfollow", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "postId", type: "uint256" }], name: "tip", outputs: [], stateMutability: "payable", type: "function" },
  { inputs: [{ name: "count", type: "uint256" }], name: "getRecent", outputs: [{ components: [{ name: "author", type: "address" }, { name: "content", type: "string" }, { name: "emoji", type: "string" }, { name: "timestamp", type: "uint256" }, { name: "likes", type: "uint256" }, { name: "tipsTotal", type: "uint256" }], type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "", type: "address" }], name: "profiles", outputs: [{ name: "username", type: "string" }, { name: "bio", type: "string" }, { name: "avatar", type: "string" }, { name: "joinedAt", type: "uint256" }, { name: "exists", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "", type: "address" }], name: "followerCount", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "", type: "address" }], name: "followingCount", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalPosts", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const AVATARS = ["🦊", "🐉", "🦋", "🌟", "🔮", "🎭", "🦁", "🐋", "🌈", "⚡", "🔥", "💎"];
const POST_EMOJIS = ["💭", "🔥", "💡", "🌍", "🎯", "⚡", "❤️", "🚀"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"feed" | "profile" | "create">("feed");
  const [content, setContent] = useState(""); const [postEmoji, setPostEmoji] = useState("💭");
  const [username, setUsername] = useState(""); const [bio, setBio] = useState(""); const [avatar, setAvatar] = useState("🦊");
  const [tipId, setTipId] = useState<number | null>(null); const [tipAmt, setTipAmt] = useState("0.001");

  const { data: posts, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getRecent", args: [BigInt(20)] });
  const { data: myProfile, refetch: refetchProfile } = useReadContract({ address: ADDR, abi: ABI, functionName: "profiles", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: total, refetch: refetchTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalPosts" });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => { if (isSuccess) { refetch(); refetchProfile(); refetchTotal(); setContent(""); setTab("feed"); } }, [isSuccess]);

  const hasProfile = myProfile?.exists;
  const fmt = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
  const fmtTime = (ts: bigint) => { const d = new Date(Number(ts) * 1000); return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">👥</span>
          <span className="font-bold text-lg">Arc Social</span>
          <span className="text-xs bg-pink-500/20 text-pink-400 border border-pink-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} posts</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6 space-y-5">
        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-2xl p-1">
          {(["feed", "create", "profile"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-pink-600 text-white" : "text-gray-500 hover:text-gray-300"}`}>
              {t === "feed" ? "🏠 Feed" : t === "create" ? "✏️ Post" : "👤 Profile"}
            </button>
          ))}
        </div>

        {/* Profile setup */}
        {tab === "profile" && isConnected && !hasProfile && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-lg">Create your profile</h2>
            <div className="flex gap-2 flex-wrap">{AVATARS.map(a => <button key={a} onClick={() => setAvatar(a)} className={`text-2xl p-2 rounded-xl ${avatar === a ? "bg-pink-500/30 ring-2 ring-pink-500 scale-110" : "hover:bg-gray-800"}`}>{a}</button>)}</div>
            <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Username" maxLength={30} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-pink-500" />
            <input value={bio} onChange={e => setBio(e.target.value)} placeholder="Bio (optional)" maxLength={160} className="w-full bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-pink-500" />
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "createProfile", args: [username, bio, avatar] })} disabled={!username || isPending} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:opacity-90 disabled:opacity-40">
              {isPending ? "Creating..." : "Create Profile"}
            </button>
          </div>
        )}

        {tab === "profile" && isConnected && hasProfile && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 text-center space-y-3">
            <div className="text-6xl">{myProfile.avatar}</div>
            <p className="font-bold text-xl">{myProfile.username}</p>
            {myProfile.bio && <p className="text-gray-400">{myProfile.bio}</p>}
            <p className="text-gray-600 text-xs font-mono">{address}</p>
          </div>
        )}

        {tab === "profile" && !isConnected && <p className="text-center text-gray-500 py-12">Connect wallet to view profile</p>}

        {tab === "create" && isConnected && hasProfile && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <div className="flex gap-3 items-start">
              <span className="text-3xl mt-1">{myProfile?.avatar}</span>
              <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="What's on your mind?" maxLength={280} rows={3} className="flex-1 bg-gray-800 rounded-xl px-4 py-3 outline-none border border-gray-700 focus:border-pink-500 resize-none" />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-1">{POST_EMOJIS.map(e => <button key={e} onClick={() => setPostEmoji(e)} className={`text-xl p-1.5 rounded-lg ${postEmoji === e ? "bg-pink-500/30 ring-2 ring-pink-500" : "hover:bg-gray-800"}`}>{e}</button>)}</div>
              <span className="text-gray-600 text-xs ml-auto">{content.length}/280</span>
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "post", args: [content, postEmoji] })} disabled={!content || isPending} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:opacity-90 disabled:opacity-40">
              {isPending ? "Posting..." : `${postEmoji} Post`}
            </button>
          </div>
        )}
        {tab === "create" && isConnected && !hasProfile && <p className="text-center text-gray-500 py-8">Create a profile first → go to Profile tab</p>}
        {tab === "create" && !isConnected && <p className="text-center text-gray-500 py-8">Connect wallet to post</p>}

        {tab === "feed" && (
          <div className="space-y-4">
            {posts && posts.length > 0 ? posts.map((p, i) => (
              <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <ProfileAvatar addr={p.author} abi={ABI} contractAddr={ADDR} />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <ProfileName addr={p.author} abi={ABI} contractAddr={ADDR} />
                      <span className="text-gray-600 text-xs">{fmtTime(p.timestamp)}</span>
                    </div>
                    <p className="text-gray-200 mt-1">{p.content}</p>
                  </div>
                  <span className="text-2xl">{p.emoji}</span>
                </div>
                <div className="flex items-center gap-4 pt-1 border-t border-gray-800">
                  <button onClick={() => isConnected && writeContract({ address: ADDR, abi: ABI, functionName: "like", args: [BigInt(Number(total ?? 0) - 1 - i)] })} className="flex items-center gap-1 text-gray-600 hover:text-pink-400 text-sm transition-all">
                    ❤️ <span>{p.likes.toString()}</span>
                  </button>
                  <div className="flex items-center gap-1">
                    {tipId === i ? (
                      <div className="flex gap-1">
                        <input value={tipAmt} onChange={e => setTipAmt(e.target.value)} type="number" step="0.001" className="w-20 bg-gray-800 rounded-lg px-2 py-1 text-xs outline-none border border-gray-700" />
                        <button onClick={() => { writeContract({ address: ADDR, abi: ABI, functionName: "tip", args: [BigInt(Number(total ?? 0) - 1 - i)], value: parseEther(tipAmt) }); setTipId(null); }} className="text-xs bg-yellow-600 hover:bg-yellow-500 px-2 py-1 rounded-lg">Send</button>
                        <button onClick={() => setTipId(null)} className="text-xs text-gray-600 px-1">✕</button>
                      </div>
                    ) : (
                      <button onClick={() => isConnected && setTipId(i)} className="flex items-center gap-1 text-gray-600 hover:text-yellow-400 text-sm transition-all">
                        💰 <span className="text-xs">{p.tipsTotal > 0n ? formatEther(p.tipsTotal) + " USDC" : "Tip"}</span>
                      </button>
                    )}
                  </div>
                  <button onClick={() => isConnected && writeContract({ address: ADDR, abi: ABI, functionName: "follow", args: [p.author] })} className="ml-auto text-xs text-gray-600 hover:text-pink-400 transition-all">+ Follow</button>
                </div>
              </div>
            )) : <p className="text-center text-gray-600 py-12">No posts yet. Be the first!</p>}
          </div>
        )}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-sm">
        Built on Arc Network · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noopener noreferrer" className="text-pink-400 hover:underline">Contract</a>
      </footer>
    </div>
  );
}

function ProfileAvatar({ addr, abi, contractAddr }: { addr: string; abi: any; contractAddr: `0x${string}` }) {
  const { data } = useReadContract({ address: contractAddr, abi, functionName: "profiles", args: [addr as `0x${string}`] });
  return <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-xl border border-gray-700 shrink-0">{data?.exists ? data.avatar : "👤"}</div>;
}
function ProfileName({ addr, abi, contractAddr }: { addr: string; abi: any; contractAddr: `0x${string}` }) {
  const { data } = useReadContract({ address: contractAddr, abi, functionName: "profiles", args: [addr as `0x${string}`] });
  return <span className="font-semibold text-sm">{data?.exists ? data.username : `${addr.slice(0, 6)}...${addr.slice(-4)}`}</span>;
}
