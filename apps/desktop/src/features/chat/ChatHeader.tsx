import { useMemo } from "react";
import {
  Hash,
  List,
  MagnifyingGlass,
  Phone,
  Users,
  VideoCamera,
} from "@phosphor-icons/react";
import { useFriendsStore } from "@/stores/friendsStore";
import { useUiStore } from "@/stores/uiStore";
import { useSyncStore } from "@/stores/syncStore";
import { useVoiceStore } from "@/stores/voiceStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import MxcImage from "@/components/media/MxcImage";
import PinnedMessagesPopover from "./PinnedMessagesPopover";

export interface ChatHeaderProps {
  roomId: string;
  channelName?: string | null;
  topic?: string | null;
  showSidebarToggle?: boolean;
  showMembersToggle?: boolean;
  onToggleSidebar?: () => void;
  onToggleMembers?: () => void;
  onToggleSearch?: () => void;
  isSearchOpen?: boolean;
}

export default function ChatHeader({
  roomId,
  channelName,
  topic,
  showSidebarToggle = false,
  showMembersToggle = false,
  onToggleSidebar,
  onToggleMembers,
  onToggleSearch,
  isSearchOpen = false,
}: ChatHeaderProps) {
  const friends = useFriendsStore((s) => s.friends);
  const selectedFriendId = useFriendsStore((s) => s.selectedFriendId);
  const activeGuildId = useUiStore((s) => s.activeGuildId);
  const myUserId = useUiStore((s) => s.myUserId);
  const presenceByUserId = useUiStore((s) => s.presenceByUserId ?? {});
  const roomMembers = useSyncStore((s) => (roomId ? s.membersByRoom[roomId] : undefined));

  // Identifica se a sala atual é uma DM (apenas quando fora de guildas)
  const isGuild = Boolean(activeGuildId && activeGuildId !== "home");
  const activeFriend = useMemo(() => {
    if (isGuild) return null;
    const byRoom = friends.find((f) => f.directRoomId === roomId);
    if (byRoom) return byRoom;

    if (selectedFriendId) {
      const bySelected = friends.find((f) => f.userId === selectedFriendId);
      if (bySelected) return bySelected;
    }

    if (roomMembers) {
      const other = roomMembers.find((m) => m.userId && m.userId !== myUserId);
      if (other) {
        return {
          friendshipId: other.userId,
          userId: other.userId,
          displayName: other.displayName || other.userId.replace(/^@/, "").split(":")[0],
          nickname: null,
          avatarUrl: other.avatarUrl ?? null,
          status: "accepted" as const,
          directRoomId: roomId,
          presence: other.presence,
        };
      }
    }

    return null;
  }, [friends, roomId, isGuild, selectedFriendId, roomMembers, myUserId]);

  const isExplicitDmRoom = roomId.startsWith("!dm_");
  const isDm = !isGuild && (Boolean(activeFriend) || isExplicitDmRoom);

  const presence = activeFriend
    ? presenceByUserId[activeFriend.userId] || activeFriend.presence || "offline"
    : "offline";

  const presenceColor =
    presence === "online"
      ? "bg-emerald-500"
      : presence === "unavailable"
      ? "bg-amber-500"
      : "bg-zinc-500";

  const presenceLabel =
    presence === "online"
      ? "Disponível"
      : presence === "unavailable"
      ? "Ausente"
      : "Offline";

  const activeVoiceChannelId = useVoiceStore((s) => s.activeVoiceChannelId);
  const connectVoice = useVoiceStore((s) => s.connectVoice);
  const disconnectVoice = useVoiceStore((s) => s.disconnectVoice);
  const isVoiceActive = isDm && activeVoiceChannelId === roomId;

  const profileDisplayName = useProfileStore((s) => s.displayName);
  const profileAvatarUrl = useProfileStore((s) => s.avatarUrl ?? s.appwriteAvatarUrl);
  const microphoneEnabled = useSettingsStore((s) => s.microphoneEnabled);
  const headphonesEnabled = useSettingsStore((s) => s.headphonesEnabled);

  const handleToggleDmVoice = () => {
    if (isVoiceActive) {
      disconnectVoice();
    } else {
      const myEffectiveName =
        profileDisplayName || myUserId?.split(":")[0].replace("@", "") || "Você";
      const myEffectiveAvatar = profileAvatarUrl || null;
      connectVoice(
        "home",
        "Mensagens Diretas",
        roomId,
        channelName || activeFriend?.displayName || "Conversa Direta",
        [
          {
            userId: myUserId || "me",
            username: myEffectiveName,
            avatarUrl: myEffectiveAvatar,
            isMuted: !microphoneEnabled,
            isDeafened: !headphonesEnabled,
            isSpeaking: false,
            volume: 100,
          },
        ],
      );
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-bd px-4 bg-bg select-none z-10">
      {/* Lado Esquerdo: Identificação do Canal ou Amigo */}
      <div className="flex items-center gap-2.5 min-w-0">
        {showSidebarToggle && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Abrir canais"
            className="cursor-pointer mr-1 rounded-lg p-1.5 text-mut hover:bg-surf2 hover:text-txt transition-colors md:hidden"
          >
            <List size={20} />
          </button>
        )}

        {isDm ? (
          activeFriend ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                {activeFriend.avatarUrl ? (
                  <MxcImage
                    mxcUrl={activeFriend.avatarUrl}
                    alt={activeFriend.displayName}
                    className="h-8 w-8 rounded-full object-cover shadow-sm"
                    width={32}
                    height={32}
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-acc/20 font-display text-xs font-bold text-acc shadow-sm">
                    {activeFriend.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-bg ${presenceColor}`}
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 leading-tight">
                <h1 className="truncate font-display text-sm font-bold text-txt">
                  {activeFriend.displayName}
                </h1>
                <p className="truncate text-[10px] text-mut font-mono">
                  {presenceLabel} {activeFriend.nickname ? `• @${activeFriend.nickname}` : `@${activeFriend.userId.replace(/^@/, "").split(":")[0]}`}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-acc/20 font-display text-xs font-bold text-acc shadow-sm">
                @
              </div>
              <div className="min-w-0 leading-tight">
                <h1 className="truncate font-display text-sm font-bold text-txt">
                  {channelName || "Conversa Direta"}
                </h1>
                <p className="truncate text-[10px] text-mut font-mono">Mensagem direta</p>
              </div>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <Hash size={20} className="text-mut shrink-0" weight="bold" />
            {channelName && (
              <h1 className="truncate font-display text-sm font-bold text-txt">
                {channelName}
              </h1>
            )}
            {topic && (
              <>
                <div className="h-4 w-[1px] bg-bd/60 mx-1 shrink-0 hidden sm:block" />
                <p className="truncate text-xs text-mut max-w-sm hidden sm:block">{topic}</p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Lado Direito: Ações Rápidas */}
      <div className="flex items-center gap-1">
        {isDm ? (
          <>
            <button
              type="button"
              onClick={handleToggleDmVoice}
              title={isVoiceActive ? "Desconectar chamada de voz" : "Iniciar chamada de voz"}
              aria-label={isVoiceActive ? "Desconectar chamada de voz" : "Iniciar chamada de voz"}
              className={`cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                isVoiceActive
                  ? "bg-acc/15 text-acc hover:bg-acc/25 shadow-xs"
                  : "text-mut hover:bg-surf2 hover:text-txt"
              }`}
            >
              <Phone size={18} weight={isVoiceActive ? "fill" : "regular"} />
            </button>

            <button
              type="button"
              title="Iniciar chamada de vídeo"
              aria-label="Iniciar chamada de vídeo"
              className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg text-mut hover:bg-surf2 hover:text-txt transition-colors"
            >
              <VideoCamera size={18} />
            </button>
          </>
        ) : (
          <PinnedMessagesPopover roomId={roomId} />
        )}

        <button
          type="button"
          onClick={onToggleSearch}
          title={isSearchOpen ? "Fechar busca (Esc)" : "Buscar mensagens (Ctrl+F)"}
          aria-label={isSearchOpen ? "Fechar busca" : "Buscar mensagens"}
          className={`cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            isSearchOpen
              ? "bg-acc/15 text-acc hover:bg-acc/25 shadow-xs"
              : "text-mut hover:bg-surf2 hover:text-txt"
          }`}
        >
          <MagnifyingGlass size={18} weight={isSearchOpen ? "bold" : "regular"} />
        </button>

        {showMembersToggle && !isDm && (
          <button
            type="button"
            onClick={onToggleMembers}
            title="Membros"
            aria-label="Membros"
            className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg text-mut hover:bg-surf2 hover:text-txt transition-colors"
          >
            <Users size={18} />
          </button>
        )}
      </div>
    </header>
  );
}

