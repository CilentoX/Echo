import { useMemo, useState, useCallback, useRef, useEffect } from "react";
import { useSyncStore } from "@/stores/syncStore";
import { useUiStore } from "@/stores/uiStore";
import { useFriendsStore } from "@/stores/friendsStore";
import { useUnreadStore } from "@/stores/unreadStore";
import { Compass, PushPin, Plus, SignIn, Sparkle } from "@phosphor-icons/react";
import CreateGuildModal from "@/features/guild/CreateGuildModal";
import JoinGuildModal from "@/features/guild/JoinGuildModal";
import GuildContextMenu from "@/features/guild/GuildContextMenu";
import { matrixService } from "@/lib/matrix/instance";
import MxcImage from "@/components/media/MxcImage";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/** Iniciais do nome da guilda (até 2 palavras) — guildas sem avatar. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/** Botão de guilda individual com suporte a reordenação por Drag & Drop e Context Menu. */
function SortableGuildButton({
  guild,
  active,
  onSelect,
}: {
  guild: { guildId: string; name: string; avatarUrl: string | null; unreadCount: number };
  active: boolean;
  onSelect: (guildId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: guild.guildId,
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
    zIndex: isDragging ? 50 : undefined,
    touchAction: "none",
  };

  const isDraggingRef = useRef(false);
  useEffect(() => {
    if (isDragging) {
      isDraggingRef.current = true;
    } else {
      const timer = setTimeout(() => {
        isDraggingRef.current = false;
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isDragging]);

  // Reactive unread selectors — re-renders when counts change
  const guildMentions = useUnreadStore((s) => s.getGuildMentions(guild.guildId));
  const guildUnread = useUnreadStore((s) => s.getGuildUnread(guild.guildId));

  const handleClick = (e: React.MouseEvent) => {
    if (isDraggingRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onSelect(guild.guildId);
    useFriendsStore.getState().setSelectedFriendId(null);
    const existing = useSyncStore.getState().channelsByGuild[guild.guildId] ?? [];
    if (existing.length > 0) {
      useUiStore.getState().setActiveChannel(existing[0].channelId);
    } else {
      useUiStore.getState().setActiveChannel(null);
    }
  };

  const hasUnread = guildMentions > 0 || guildUnread > 0;
  const badgeCount = guildMentions > 0 ? guildMentions : guildUnread;
  const badgeColor = guildMentions > 0 ? "bg-acc" : "bg-err";

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="relative group flex items-center justify-center w-full select-none"
    >
      {/* Pill indicador ativo/hover */}
      <span
        className={`absolute left-0 w-1 rounded-r-full bg-txt transition-all duration-200 pointer-events-none ${
          active
            ? "h-10 opacity-100"
            : "h-0 opacity-0 group-hover:h-5 group-hover:opacity-100"
        }`}
      />

      <GuildContextMenu guild={guild}>
        <button
          type="button"
          title={guild.name}
          aria-label={guild.name}
          aria-current={active ? "true" : undefined}
          onClick={handleClick}
          className={`cursor-pointer flex h-12 w-12 items-center justify-center font-display text-sm transition-all duration-200 overflow-hidden ${
            active
              ? "rounded-2xl bg-acc text-bg shadow-md shadow-acc/20 font-bold"
              : "rounded-full dark:bg-white/[0.04] bg-black/[0.05] text-mut hover:rounded-2xl dark:hover:bg-white/[0.08] hover:bg-black/[0.08] hover:text-txt font-medium"
          }`}
        >
          {guild.avatarUrl ? (
            <MxcImage
              mxcUrl={guild.avatarUrl}
              alt={guild.name}
              name={guild.name}
              userId={guild.guildId}
              fallbackShape="rounded"
              className="w-full h-full object-cover pointer-events-none"
              width={48}
              height={48}
            />
          ) : (
            <span>{initials(guild.name)}</span>
          )}
        </button>
      </GuildContextMenu>

      {hasUnread && (
        <span
          aria-label={`${badgeCount} ${guildMentions > 0 ? "menções" : "não lidas"} em ${guild.name}`}
          className={`absolute right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-bg shadow-sm pointer-events-none z-10 ${badgeColor}`}
        >
          {badgeCount}
        </span>
      )}
    </div>
  );
}

export interface CommunityRailProps {
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onOpenCreate?: () => void;
  onOpenJoin?: () => void;
}

export default function CommunityRail({
  onOpenProfile: _onOpenProfile,
  onOpenSettings: _onOpenSettings,
  onOpenCreate,
  onOpenJoin,
}: CommunityRailProps) {
  const guilds = useSyncStore((s) => s.guilds);
  const reorderGuilds = useSyncStore((s) => s.reorderGuilds);
  const activeGuildId = useUiStore((s) => s.activeGuildId);
  const homeTab = useUiStore((s) => s.homeTab);
  const setActiveGuild = useUiStore((s) => s.setActiveGuild);
  const setActiveChannel = useUiStore((s) => s.setActiveChannel);
  const setHomeTab = useUiStore((s) => s.setHomeTab);
  const myUserId = useUiStore((s) => s.myUserId);
  const pinnedGuildIds = useUiStore((s) => s.pinnedGuilds);

  // Guildas fixadas na dock de acesso rápido (preservando ordem de fixação)
  const pinnedGuilds = useMemo(() => {
    return pinnedGuildIds
      .map((id) => guilds.find((g) => g.guildId === id))
      .filter(Boolean) as typeof guilds;
  }, [pinnedGuildIds, guilds]);

  // Guildas não fixadas para a lista principal
  const unpinnedGuilds = useMemo(() => {
    const pinnedSet = new Set(pinnedGuildIds);
    return guilds.filter((g) => !pinnedSet.has(g.guildId));
  }, [guilds, pinnedGuildIds]);

  // --- @dnd-kit server reordering ---
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragId(null);
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const currentOrder = unpinnedGuilds.map((g) => g.guildId);
      const oldIndex = currentOrder.indexOf(active.id as string);
      const newIndex = currentOrder.indexOf(over.id as string);
      if (oldIndex === -1 || newIndex === -1) return;
      const reordered = arrayMove(currentOrder, oldIndex, newIndex);
      reorderGuilds(reordered);
    },
    [unpinnedGuilds, reorderGuilds],
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragId(null);
  }, []);

  const activeDragGuild = useMemo(
    () => guilds.find((g) => g.guildId === activeDragId),
    [guilds, activeDragId],
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const handleCreated = (guild: {
    guildId: string;
    name: string;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
    createdBy?: string | null;
  }) => {
    const effectiveCreator =
      guild.createdBy ||
      myUserId ||
      (typeof matrixService?.getUserId === "function" ? matrixService.getUserId() : null) ||
      null;
    useSyncStore.getState().setGuilds([
      ...guilds,
      {
        ...guild,
        avatarUrl: guild.avatarUrl ?? null,
        bannerUrl: guild.bannerUrl ?? null,
        unreadCount: 0,
        createdBy: effectiveCreator,
      },
    ]);
    setActiveGuild(guild.guildId);
  };

  const handleJoined = (guild: { guildId: string; name: string }) => {
    if (!guilds.some((g) => g.guildId === guild.guildId)) {
      useSyncStore.getState().setGuilds([
        ...guilds,
        { guildId: guild.guildId, name: guild.name, avatarUrl: null, unreadCount: 0 },
      ]);
    }
    setActiveGuild(guild.guildId);
    setActiveChannel(null);
  };

  const isHomeActive = (activeGuildId === "home" || !activeGuildId) && homeTab !== "discover";
  const isDiscoverActive = (activeGuildId === "home" || !activeGuildId) && homeTab === "discover";

  const handleHomeClick = () => {
    setActiveGuild("home");
    setActiveChannel(null);
    setHomeTab("friends");
    useFriendsStore.getState().setSelectedFriendId(null);
  };

  const handleDiscoverClick = () => {
    setActiveGuild("home");
    setActiveChannel(null);
    setHomeTab("discover");
    useFriendsStore.getState().setSelectedFriendId(null);
    useFriendsStore.getState().setActiveTab("discover");
    void useFriendsStore.getState().loadDiscoveredUsers();
  };

  return (
    <nav
      data-column="rail"
      aria-label="Comunidades"
      className="flex h-full w-[72px] shrink-0 flex-col items-center border-r border-bd-subtle bg-rail py-3 select-none"
    >
      {/* Botão Home / Mensagens Diretas — fixo no topo com pill indicador */}
      <div className="relative group flex items-center justify-center w-full">
        <span
          className={`absolute left-0 w-1 rounded-r-full bg-txt transition-all duration-200 pointer-events-none ${
            isHomeActive
              ? "h-10 opacity-100"
              : "h-0 opacity-0 group-hover:h-5 group-hover:opacity-100"
          }`}
        />
        <button
          type="button"
          aria-label="Home"
          title="Mensagens Diretas e Amigos"
          onClick={handleHomeClick}
          className={`cursor-pointer flex h-12 w-12 items-center justify-center font-display text-sm transition-all duration-200 ${
            isHomeActive
              ? "rounded-2xl bg-acc text-bg shadow-md shadow-acc/20"
              : "rounded-full dark:bg-white/[0.04] bg-black/[0.05] text-mut hover:rounded-2xl dark:hover:bg-white/[0.08] hover:bg-black/[0.08] hover:text-txt"
          }`}
        >
          <img
            src="/echo-logo.png"
            alt="Echo"
            className="w-6 h-6 object-contain pointer-events-none transition-transform duration-200 group-hover:scale-110"
            onError={(e) => {
              // Fallback gracioso se a imagem não carregar no ambiente
              (e.currentTarget as HTMLElement).style.display = "none";
            }}
          />
          <Sparkle size={20} className="hidden only:block text-acc" aria-hidden />
        </button>
      </div>

      {/* Separador superior sutil */}
      <div className="w-8 h-[2px] bg-bd-subtle rounded-full shrink-0 my-2" />

      {/* Container Rolável de Servidores e Ações — nunca corta botões */}
      <div className="flex-1 w-full flex flex-col items-center gap-2.5 overflow-y-auto overflow-x-hidden scrollbar-none py-1">
        {/* Seção de Guildas Fixadas na Dock de Acesso Rápido */}
        {pinnedGuilds.length > 0 && (
          <>
            <div className="relative group flex items-center justify-center w-full" title="Guildas fixadas">
              <PushPin size={10} weight="fill" className="text-acc/60 mb-0.5" />
            </div>
            {pinnedGuilds.map((guild) => {
              const active = guild.guildId === activeGuildId;
              return (
                <SortableGuildButton
                  key={`pinned-${guild.guildId}`}
                  guild={guild}
                  active={active}
                  onSelect={setActiveGuild}
                />
              );
            })}
            <div className="w-8 h-[2px] bg-bd-subtle rounded-full shrink-0 my-1" />
          </>
        )}

        {/* Guildas com Drag and Drop Sortable */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <SortableContext
            items={unpinnedGuilds.map((g) => g.guildId)}
            strategy={verticalListSortingStrategy}
          >
            {unpinnedGuilds.map((guild) => {
              const active = guild.guildId === activeGuildId;
              return (
                <SortableGuildButton
                  key={guild.guildId}
                  guild={guild}
                  active={active}
                  onSelect={setActiveGuild}
                />
              );
            })}
          </SortableContext>

          <DragOverlay dropAnimation={null}>
            {activeDragGuild ? (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-acc text-bg shadow-xl shadow-acc/30 scale-105 cursor-grabbing overflow-hidden">
                {activeDragGuild.avatarUrl ? (
                  <MxcImage
                    mxcUrl={activeDragGuild.avatarUrl}
                    alt={activeDragGuild.name}
                    name={activeDragGuild.name}
                    userId={activeDragGuild.guildId}
                    fallbackShape="rounded"
                    className="w-full h-full object-cover"
                    width={48}
                    height={48}
                  />
                ) : (
                  <span className="font-display text-sm font-bold">
                    {initials(activeDragGuild.name)}
                  </span>
                )}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* Separador entre servidores e botões de ação */}
        <div className="w-8 h-[2px] bg-bd-subtle rounded-full shrink-0 my-1" />

        {/* Botão + cria guilda própria */}
        <div className="relative group flex items-center justify-center w-full">
          <span className="absolute left-0 w-1 rounded-r-full bg-txt transition-all duration-200 h-0 opacity-0 group-hover:h-5 group-hover:opacity-100 pointer-events-none" />
          <button
            type="button"
            aria-label="Criar guilda"
            title="Criar guilda"
            onClick={() => (onOpenCreate ? onOpenCreate() : setCreateOpen(true))}
            className="cursor-pointer flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-bd-subtle dark:border-white/[0.15] border-black/[0.15] text-mut hover:rounded-2xl hover:border-acc hover:text-acc hover:bg-acc/10 transition-all duration-200 active:scale-95"
          >
            <Plus size={20} aria-hidden />
          </button>
        </div>

        {/* Botão Descobrir Pessoas e Comunidades */}
        <div className="relative group flex items-center justify-center w-full">
          <span
            className={`absolute left-0 w-1 rounded-r-full bg-txt transition-all duration-200 pointer-events-none ${
              isDiscoverActive
                ? "h-10 opacity-100"
                : "h-0 opacity-0 group-hover:h-5 group-hover:opacity-100"
            }`}
          />
          <button
            type="button"
            aria-label="Descobrir pessoas e comunidades"
            title="Descobrir pessoas e comunidades"
            onClick={handleDiscoverClick}
            className={`cursor-pointer flex h-12 w-12 items-center justify-center transition-all duration-200 ${
              isDiscoverActive
                ? "rounded-2xl bg-acc text-bg shadow-md shadow-acc/20 font-bold"
                : "rounded-full dark:bg-white/[0.04] bg-black/[0.05] text-mut hover:rounded-2xl dark:hover:bg-white/[0.08] hover:bg-black/[0.08] hover:text-txt"
            }`}
          >
            <Compass size={20} weight={isDiscoverActive ? "fill" : "regular"} aria-hidden />
          </button>
        </div>

        {/* Botão entrar em guilda existente com convite */}
        <div className="relative group flex items-center justify-center w-full">
          <span className="absolute left-0 w-1 rounded-r-full bg-txt transition-all duration-200 h-0 opacity-0 group-hover:h-5 group-hover:opacity-100 pointer-events-none" />
          <button
            type="button"
            aria-label="Entrar em uma guilda"
            title="Entrar em uma guilda (link ou código)"
            onClick={() => (onOpenJoin ? onOpenJoin() : setJoinOpen(true))}
            className="cursor-pointer flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-bd-subtle dark:border-white/[0.15] border-black/[0.15] text-mut hover:rounded-2xl hover:border-acc hover:text-acc hover:bg-acc/10 transition-all duration-200 active:scale-95"
          >
            <SignIn size={20} aria-hidden />
          </button>
        </div>
      </div>

      {/* Fallback de modais internos quando não controlados por parent */}
      {!onOpenCreate && (
        <CreateGuildModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreate={(data) =>
            matrixService.createGuild(data, myUserId || matrixService.getUserId() || "")
          }
          onCreated={handleCreated}
          onOpenJoin={() => {
            setCreateOpen(false);
            setJoinOpen(true);
          }}
        />
      )}

      {!onOpenJoin && (
        <JoinGuildModal
          open={joinOpen}
          onClose={() => setJoinOpen(false)}
          onJoined={handleJoined}
          onOpenCreate={() => {
            setJoinOpen(false);
            setCreateOpen(true);
          }}
        />
      )}
    </nav>
  );
}
