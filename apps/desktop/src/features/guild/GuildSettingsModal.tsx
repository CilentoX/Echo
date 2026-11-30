import { useState, useRef, useEffect } from "react";
import {
  X,
  Trash,
  Camera,
  Gear,
  ShieldCheck,
  Users,
  Link as LinkIcon,
  Plus,
  Check,
  Copy,
  WarningCircle,
  Info,
  UserPlus,
  CaretDown,
  CaretUp,
  UserCheck,
  Clock,
  Smiley,
} from "@phosphor-icons/react";
import { matrixService } from "@/lib/matrix/instance";
import { useSyncStore } from "@/stores/syncStore";
import { useUiStore } from "@/stores/uiStore";
import ImageEditor from "@/components/media/ImageEditor";
import MxcImage from "@/components/media/MxcImage";
import { useEchoApi, GuildRole, GuildInviteItem, GuildMembersData } from "@/lib/api/echoApi";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface GuildSettingsModalProps {
  open: boolean;
  onClose: () => void;
  guild: {
    guildId: string;
    name: string;
    avatarUrl?: string | null;
    description?: string | null;
    bannerUrl?: string | null;
    createdBy?: string | null;
  };
  onSave?: (updates: {
    name: string;
    iconUrl?: string | null;
    bannerUrl?: string | null;
    description?: string | null;
  }) => Promise<void>;
}

type TabType = "overview" | "roles" | "members" | "invites" | "emojis";

const PRESET_COLORS = [
  "#0FB9A8", // Echo Teal
  "#8b5cf6", // Purple
  "#3b82f6", // Blue
  "#06b6d4", // Cyan
  "#ec4899", // Pink
  "#f59e0b", // Amber
  "#10b981", // Emerald
  "#94a3b8", // Slate
];

const AVAILABLE_PERMISSIONS: { id: string; name: string; desc: string }[] = [
  {
    id: "MANAGE_GUILD",
    name: "Gerenciar Servidor",
    desc: "Permite alterar nome, ícone, banner e configurações gerais do servidor.",
  },
  {
    id: "MANAGE_ROLES",
    name: "Gerenciar Cargos",
    desc: "Permite criar, editar e excluir cargos e gerenciar permissões.",
  },
  {
    id: "MANAGE_CHANNELS",
    name: "Gerenciar Canais",
    desc: "Permite criar, editar e excluir canais de texto e voz.",
  },
  {
    id: "CREATE_INVITE",
    name: "Criar Convites",
    desc: "Permite gerar links de convite para trazer novas pessoas.",
  },
  {
    id: "KICK_MEMBERS",
    name: "Expulsar Membros",
    desc: "Permite remover membros indesejados da comunidade.",
  },
  {
    id: "BAN_MEMBERS",
    name: "Banir Membros",
    desc: "Impede permanentemente que membros retornem à guilda.",
  },
  {
    id: "SEND_MESSAGES",
    name: "Enviar Mensagens",
    desc: "Permite publicar mensagens nos canais de texto.",
  },
  {
    id: "MANAGE_MESSAGES",
    name: "Gerenciar Mensagens",
    desc: "Permite deletar ou fixar mensagens enviadas por outros usuários.",
  },
  {
    id: "CONNECT_VOICE",
    name: "Conectar em Voz",
    desc: "Permite entrar e falar nas salas de conferência por voz.",
  },
];

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return "E";
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const PRESET_EMOJI_TEMPLATES = [
  { name: "echo_hype", url: "https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f525.svg" },
  { name: "echo_cool", url: "https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f60e.svg" },
  { name: "echo_gg", url: "https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f3c6.svg" },
  { name: "echo_heart", url: "https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f496.svg" },
];

const EMPTY_GUILD_EMOJIS: readonly any[] = Object.freeze([]);

export default function GuildSettingsModal({
  open,
  onClose,
  guild,
  onSave,
}: GuildSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>("overview");

  // Overview tab state
  const [name, setName] = useState(guild.name);
  const [description, setDescription] = useState(guild.description ?? "");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(guild.avatarUrl ?? null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(guild.bannerUrl ?? null);

  // Editor states
  const [iconEditorOpen, setIconEditorOpen] = useState(false);
  const [bannerEditorOpen, setBannerEditorOpen] = useState(false);
  const [rawIconUrl, setRawIconUrl] = useState<string | null>(null);
  const [rawBannerUrl, setRawBannerUrl] = useState<string | null>(null);

  const [savingOverview, setSavingOverview] = useState(false);
  const [deletingGuild, setDeletingGuild] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Roles tab state
  const [roles, setRoles] = useState<GuildRole[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleColor, setRoleColor] = useState("#0FB9A8");
  const [roleIsHoisted, setRoleIsHoisted] = useState(false);
  const [rolePermissions, setRolePermissions] = useState<string[]>([]);
  const [savingRole, setSavingRole] = useState(false);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // Members tab state
  const [membersData, setMembersData] = useState<GuildMembersData | null>(null);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [myGuildNickname, setMyGuildNickname] = useState("");
  const [savingNickname, setSavingNickname] = useState(false);
  const [nicknameMessage, setNicknameMessage] = useState<string | null>(null);

  // Invites tab state
  const [invites, setInvites] = useState<GuildInviteItem[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [expandedInvites, setExpandedInvites] = useState<Record<string, boolean>>({});

  // Emojis tab state
  const guildEmojis = useSyncStore((s) => s.guildEmojis[guild.guildId] ?? EMPTY_GUILD_EMOJIS);
  const addGuildEmoji = useSyncStore((s) => s.addGuildEmoji);
  const removeGuildEmoji = useSyncStore((s) => s.removeGuildEmoji);
  const setGuildRoles = useSyncStore((s) => s.setGuildRoles);

  const [addEmojiOpen, setAddEmojiOpen] = useState(false);
  const [newEmojiName, setNewEmojiName] = useState("");
  const [newEmojiUrl, setNewEmojiUrl] = useState("");

  const handleSaveEmoji = () => {
    if (!newEmojiName.trim() || !newEmojiUrl.trim()) return;
    addGuildEmoji(guild.guildId, {
      name: newEmojiName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ""),
      url: newEmojiUrl.trim(),
    });
    setNewEmojiName("");
    setNewEmojiUrl("");
    setAddEmojiOpen(false);
    setStatusMessage("Emoji adicionado com sucesso!");
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleMoveRole = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= roles.length) return;
    const newRoles = [...roles];
    const temp = newRoles[index]!;
    newRoles[index] = newRoles[targetIndex]!;
    newRoles[targetIndex] = temp;
    setRoles(newRoles);
    setGuildRoles(guild.guildId, newRoles);
  };

  const toggleExpandedInvite = (id: string) => {
    setExpandedInvites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const iconInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const echoApi = useEchoApi();
  const myUserId = useUiStore((state) => state.myUserId);

  // Determine if current user is owner
  const isOwner =
    Boolean(myUserId && guild.createdBy && guild.createdBy === myUserId) ||
    Boolean(myUserId && (!guild.createdBy || guild.createdBy === myUserId));

  const setGuilds = useSyncStore((state) => state.setGuilds);
  const setActiveGuild = useUiStore((state) => state.setActiveGuild);
  const setActiveChannel = useUiStore((state) => state.setActiveChannel);

  const prevOpenRef = useRef(false);
  const prevGuildIdRef = useRef<string | null>(null);

  // Revoke blob URLs on unmount
  useEffect(() => {
    return () => {
      if (rawIconUrl?.startsWith("blob:")) URL.revokeObjectURL(rawIconUrl);
      if (rawBannerUrl?.startsWith("blob:")) URL.revokeObjectURL(rawBannerUrl);
      if (iconPreview?.startsWith("blob:")) URL.revokeObjectURL(iconPreview);
      if (bannerPreview?.startsWith("blob:")) URL.revokeObjectURL(bannerPreview);
    };
  }, [rawIconUrl, rawBannerUrl, iconPreview, bannerPreview]);

  // Reset form only when modal opens or switches to a different guild
  useEffect(() => {
    if (open) {
      const isNewlyOpened = !prevOpenRef.current;
      const isDifferentGuild = prevGuildIdRef.current !== guild.guildId;

      if (isNewlyOpened || isDifferentGuild) {
        // Revoke old blob previews before overwriting with server URLs
        if (iconPreview?.startsWith("blob:")) URL.revokeObjectURL(iconPreview);
        if (bannerPreview?.startsWith("blob:")) URL.revokeObjectURL(bannerPreview);
        if (rawIconUrl?.startsWith("blob:")) URL.revokeObjectURL(rawIconUrl);
        if (rawBannerUrl?.startsWith("blob:")) URL.revokeObjectURL(rawBannerUrl);

        setName(guild.name);
        setDescription(guild.description ?? "");
        setIconPreview(guild.avatarUrl ?? null);
        setBannerPreview(guild.bannerUrl ?? null);
        setIconFile(null);
        setBannerFile(null);
        setRawIconUrl(null);
        setRawBannerUrl(null);
        setErrorMessage(null);
        setStatusMessage(null);
        setActiveTab("overview");
        void loadRoles();
        void loadMembers();
        void loadInvites();
      }
    }

    prevOpenRef.current = open;
    prevGuildIdRef.current = open ? guild.guildId : null;
  }, [open, guild.guildId]);

  const loadRoles = async () => {
    try {
      setLoadingRoles(true);
      const list = await echoApi.getGuildRoles(guild.guildId);
      setRoles(list);
      if (list.length > 0 && !selectedRoleId) {
        selectRole(list[0]);
      }
    } catch {
      // Ignora falha de rede
    } finally {
      setLoadingRoles(false);
    }
  };

  const loadMembers = async () => {
    try {
      setLoadingMembers(true);
      const data = await echoApi.getGuildMembersData(guild.guildId);
      setMembersData(data);
      if (Array.isArray(data?.memberProfiles)) {
        useSyncStore.getState().setGuildMemberProfiles(guild.guildId, data.memberProfiles);
      }
      if (myUserId && data?.memberProfiles) {
        const myProfile = data.memberProfiles.find((mp) => mp.userId === myUserId);
        if (myProfile?.nickname) {
          setMyGuildNickname(myProfile.nickname);
        } else {
          setMyGuildNickname("");
        }
      }
    } catch {
      // Ignora falha
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleSaveGuildNickname = async () => {
    try {
      setSavingNickname(true);
      setNicknameMessage(null);
      const nickToSave = myGuildNickname.trim() || null;
      await echoApi.setGuildMemberNickname(guild.guildId, nickToSave);
      if (myUserId) {
        useSyncStore.getState().setMemberGuildNickname(guild.guildId, myUserId, nickToSave);
      }
      setNicknameMessage(nickToSave ? "Apelido atualizado para este servidor!" : "Apelido redefinido para o padrão global.");
      await loadMembers();
    } catch {
      setErrorMessage("Falha ao atualizar apelido do servidor.");
    } finally {
      setSavingNickname(false);
      setTimeout(() => setNicknameMessage(null), 3000);
    }
  };

  const loadInvites = async () => {
    try {
      setLoadingInvites(true);
      const list = await echoApi.listGuildInvites(guild.guildId);
      setInvites(list);
    } catch {
      // Ignora falha
    } finally {
      setLoadingInvites(false);
    }
  };

  const selectRole = (r: GuildRole) => {
    setSelectedRoleId(r.id);
    setRoleName(r.name);
    setRoleColor(r.color || "#0FB9A8");
    setRoleIsHoisted(r.isHoisted);
    setRolePermissions(r.permissions || []);
  };

  // ── Overview Handlers ──────────────────────────────────────────

  const handleIconSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Selecione um arquivo de imagem válido.");
      return;
    }
    const url = URL.createObjectURL(file);
    setRawIconUrl(url);
    setIconEditorOpen(true);
    e.target.value = "";
  };

  const handleIconConfirm = (croppedFile: File) => {
    setIconFile(croppedFile);
    if (iconPreview && iconPreview.startsWith("blob:")) URL.revokeObjectURL(iconPreview);
    setIconPreview(URL.createObjectURL(croppedFile));
    setIconEditorOpen(false);
  };

  const handleBannerSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Selecione um arquivo de imagem válido.");
      return;
    }
    const url = URL.createObjectURL(file);
    setRawBannerUrl(url);
    setBannerEditorOpen(true);
    e.target.value = "";
  };

  const handleBannerConfirm = (croppedFile: File) => {
    setBannerFile(croppedFile);
    if (bannerPreview && bannerPreview.startsWith("blob:")) URL.revokeObjectURL(bannerPreview);
    setBannerPreview(URL.createObjectURL(croppedFile));
    setBannerEditorOpen(false);
  };

  const handleSaveOverview = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage("Dê um nome para a guilda.");
      return;
    }
    setSavingOverview(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      let iconUrl: string | undefined = iconPreview === null ? undefined : guild.avatarUrl ?? undefined;
      let bannerUrl: string | undefined = bannerPreview === null ? undefined : guild.bannerUrl ?? undefined;

      if (iconFile) {
        iconUrl = await echoApi.uploadChatMedia(iconFile);
      }
      if (bannerFile) {
        bannerUrl = await echoApi.uploadChatMedia(bannerFile);
      }

      if (onSave) {
        await onSave({
          name: trimmed,
          iconUrl,
          bannerUrl,
          description: description.trim() || undefined,
        });
      } else {
        await echoApi.upsertGuildProfile(guild.guildId, {
          name: trimmed,
          avatarUrl: iconUrl,
          bannerUrl,
          description: description.trim() || null,
        });
      }

      // Atualiza store local
      const current = useSyncStore.getState().guilds;
      setGuilds(
        current.map((g) =>
          g.guildId === guild.guildId
            ? {
                ...g,
                name: trimmed,
                avatarUrl: iconUrl !== undefined ? iconUrl : g.avatarUrl,
                bannerUrl: bannerUrl !== undefined ? bannerUrl : g.bannerUrl,
                description: description.trim() || undefined,
              }
            : g,
        ),
      );

      setStatusMessage("Alterações salvas com sucesso!");
      setTimeout(() => setStatusMessage(null), 3000);
    } catch {
      setErrorMessage("Não foi possível salvar as alterações.");
    } finally {
      setSavingOverview(false);
    }
  };

  const handleDeleteGuild = async () => {
    setDeletingGuild(true);
    setErrorMessage(null);
    try {
      await matrixService.deleteGuild(guild.guildId);
      const current = useSyncStore.getState().guilds;
      setGuilds(current.filter((g) => g.guildId !== guild.guildId));
      const ui = useUiStore.getState();
      if (ui.activeGuildId === guild.guildId) {
        setActiveGuild(null);
        setActiveChannel(null);
      }
      setConfirmDeleteOpen(false);
      onClose();
    } catch {
      setErrorMessage("Não foi possível excluir a guilda.");
    } finally {
      setDeletingGuild(false);
    }
  };

  // ── Role Management Handlers ────────────────────────────────────

  const handleCreateRole = async () => {
    try {
      const newRole = await echoApi.createGuildRole(guild.guildId, {
        name: "Novo Cargo",
        color: "#0FB9A8",
        position: roles.length,
        isHoisted: false,
        permissions: ["SEND_MESSAGES", "CONNECT_VOICE"],
      });
      const updated = [...roles, newRole];
      setRoles(updated);
      setGuildRoles(guild.guildId, updated);
      selectRole(newRole);
    } catch {
      setErrorMessage("Falha ao criar novo cargo.");
    }
  };

  const handleSaveRole = async () => {
    if (!selectedRoleId) return;
    setSavingRole(true);
    setErrorMessage(null);
    try {
      const updated = await echoApi.updateGuildRole(guild.guildId, selectedRoleId, {
        name: roleName.trim() || "Cargo",
        color: roleColor,
        isHoisted: roleIsHoisted,
        permissions: rolePermissions,
      });
      setRoles(roles.map((r) => (r.id === selectedRoleId ? updated : r)));
      setStatusMessage("Cargo atualizado!");
      setGuildRoles(guild.guildId, roles.map((r) => (r.id === selectedRoleId ? updated : r)));
      setTimeout(() => setStatusMessage(null), 2500);
    } catch {
      setErrorMessage("Falha ao salvar cargo.");
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    try {
      await echoApi.deleteGuildRole(guild.guildId, roleId);
      const nextRoles = roles.filter((r) => r.id !== roleId);
      setRoles(nextRoles);
      setGuildRoles(guild.guildId, nextRoles);
      if (selectedRoleId === roleId) {
        if (nextRoles.length > 0) selectRole(nextRoles[0]);
        else setSelectedRoleId(null);
      }
    } catch {
      setErrorMessage("Falha ao excluir cargo.");
    }
  };

  const togglePermission = (permId: string) => {
    setRolePermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId],
    );
  };

  // ── Invites Handlers ────────────────────────────────────────────

  const handleCreateNewInvite = async () => {
    setCreatingInvite(true);
    try {
      await echoApi.createGuildInvite(guild.guildId, { expiresInHours: 168 });
      await loadInvites();
    } catch {
      setErrorMessage("Falha ao criar convite.");
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    try {
      await echoApi.deleteGuildInvite(guild.guildId, inviteId);
      setInvites(invites.filter((i) => i.id !== inviteId));
    } catch {
      setErrorMessage("Falha ao remover convite.");
    }
  };

  const handleCopyInvite = async (url: string, code: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Ignora erro
    }
  };

  if (!open) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent
          showCloseButton={false}
          className={`w-full sm:max-w-[780px] max-h-[88vh] overflow-hidden rounded-2xl border border-bd-glass bg-card-bg p-0 shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150 flex flex-col gap-0 text-txt ${
            iconEditorOpen || bannerEditorOpen ? "pointer-events-none select-none opacity-40 transition-opacity" : ""
          }`}
          inert={iconEditorOpen || bannerEditorOpen ? true : undefined}
          aria-hidden={iconEditorOpen || bannerEditorOpen ? true : undefined}
          onPointerDownOutside={(e) => {
            if (iconEditorOpen || bannerEditorOpen) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (iconEditorOpen || bannerEditorOpen) e.preventDefault();
          }}
        >
          {/* Header Superior Padrão Guild Modal */}
          <div className="relative p-5 pb-4 border-b border-bd-subtle flex items-center justify-between shrink-0 bg-surf/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-acc text-bg flex items-center justify-center font-display font-bold text-sm shadow-md shadow-acc/20">
                <Gear size={20} weight="bold" />
              </div>
              <div>
                <DialogTitle className="font-display text-base font-semibold text-txt flex items-center gap-2">
                  Configurações do Servidor
                  <span className="text-xs px-2 py-0.5 rounded-md dark:bg-white/[0.06] bg-black/[0.06] text-mut font-normal">
                    {guild.name}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-mut/80 mt-0.5">
                  Gerencie informações visuais, cargos com permissões e convites ativos.
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="cursor-pointer rounded-xl p-1.5 text-mut dark:hover:bg-white/[0.06] hover:bg-black/[0.06] hover:text-txt active:scale-95 transition-all"
            >
              <X size={18} weight="bold" />
            </button>
          </div>

          {/* Banner de permissão se não for o dono */}
          {!isOwner && (
            <div className="px-5 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
              <WarningCircle size={16} weight="bold" className="shrink-0" />
              <span>
                Apenas o dono da guilda possui permissão para salvar alterações ou modificar cargos.
              </span>
            </div>
          )}

          {/* Navegação por Abas no Topo */}
          <div className="flex items-center gap-2 px-5 py-2.5 border-b border-bd-subtle bg-userbar-bg shrink-0 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`cursor-pointer px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                activeTab === "overview"
                  ? "bg-acc text-bg shadow-sm shadow-acc/20"
                  : "text-mut dark:hover:bg-white/[0.04] hover:bg-black/[0.04] hover:text-txt"
              }`}
            >
              <Info size={15} weight="bold" />
              Visão Geral
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("roles")}
              className={`cursor-pointer px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                activeTab === "roles"
                  ? "bg-acc text-bg shadow-sm shadow-acc/20"
                  : "text-mut dark:hover:bg-white/[0.04] hover:bg-black/[0.04] hover:text-txt"
              }`}
            >
              <ShieldCheck size={15} weight="bold" />
              Cargos & Permissões
              {roles.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    activeTab === "roles" ? "bg-bg/20 text-bg" : "dark:bg-white/[0.08] bg-black/[0.06] text-mut"
                  }`}
                >
                  {roles.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("members")}
              className={`cursor-pointer px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                activeTab === "members"
                  ? "bg-acc text-bg shadow-sm shadow-acc/20"
                  : "text-mut dark:hover:bg-white/[0.04] hover:bg-black/[0.04] hover:text-txt"
              }`}
            >
              <Users size={15} weight="bold" />
              Membros
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("invites")}
              className={`cursor-pointer px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                activeTab === "invites"
                  ? "bg-acc text-bg shadow-sm shadow-acc/20"
                  : "text-mut dark:hover:bg-white/[0.04] hover:bg-black/[0.04] hover:text-txt"
              }`}
            >
              <LinkIcon size={15} weight="bold" />
              Convites
              {invites.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    activeTab === "invites" ? "bg-bg/20 text-bg" : "dark:bg-white/[0.08] bg-black/[0.06] text-mut"
                  }`}
                >
                  {invites.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("emojis")}
              className={`cursor-pointer px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                activeTab === "emojis"
                  ? "bg-acc text-bg shadow-sm shadow-acc/20"
                  : "text-mut dark:hover:bg-white/[0.04] hover:bg-black/[0.04] hover:text-txt"
              }`}
            >
              <Smiley size={15} weight="bold" />
              Emojis
              {guildEmojis.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    activeTab === "emojis" ? "bg-bg/20 text-bg" : "dark:bg-white/[0.08] bg-black/[0.06] text-mut"
                  }`}
                >
                  {guildEmojis.length}
                </span>
              )}
            </button>
          </div>

          {/* Feedback de Status / Erro */}
          {statusMessage && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-acc/10 border border-acc/20 text-acc text-xs flex items-center gap-2">
              <Check size={16} weight="bold" />
              <span>{statusMessage}</span>
            </div>
          )}
          {errorMessage && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center gap-2">
              <WarningCircle size={16} weight="bold" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Área de Conteúdo da Aba Ativa */}
          <div className="flex-1 overflow-y-auto scrollbar-thin p-6">
            {/* ── ABA 1: VISÃO GERAL ──────────────────────────────────── */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                {/* Hero Preview Interativo */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-mut/80 px-0.5">
                    <span>Personalização Visual</span>
                    <span className="text-[10px] font-normal lowercase tracking-normal text-mut/50">
                      Clique para alterar imagem
                    </span>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden border border-bd-subtle dark:bg-[#0d1017] bg-surf2/40 shadow-inner group/hero">
                    {/* Área do Banner */}
                    <div
                      onClick={() => isOwner && bannerInputRef.current?.click()}
                      className={`relative h-32 w-full dark:bg-gradient-to-br dark:from-indigo-950/60 dark:via-purple-950/40 dark:to-slate-950 bg-gradient-to-br from-slate-200 via-zinc-100 to-slate-100 overflow-hidden group/banner flex items-center justify-center transition-all ${
                        isOwner ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      {bannerPreview ? (
                        <img
                          src={bannerPreview}
                          alt="Banner da guilda"
                          className="w-full h-full object-cover group-hover/banner:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-mut/60 gap-1.5 transition-colors group-hover/banner:text-txt">
                          <div className="p-2 rounded-xl dark:bg-white/[0.04] bg-card-bg/80 border border-bd-subtle backdrop-blur-sm dark:group-hover/banner:bg-white/[0.08] group-hover/banner:bg-card-bg group-hover/banner:border-acc/40 transition-all">
                            <Camera size={18} className="group-hover/banner:text-acc transition-colors" />
                          </div>
                          <span className="text-[11px] font-medium">Adicionar banner (16:9)</span>
                        </div>
                      )}

                      {/* Overlay no Hover para o Dono */}
                      {bannerPreview && isOwner && (
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/banner:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                          <span className="px-3 py-1.5 rounded-xl bg-black/60 text-xs font-medium text-white backdrop-blur-md flex items-center gap-1.5 border border-white/10">
                            <Camera size={14} /> Trocar banner
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBannerFile(null);
                              setBannerPreview(null);
                            }}
                            className="cursor-pointer p-1.5 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/40 transition-colors"
                            title="Remover banner"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Avatar Flutuante e Título Dinâmico */}
                    <div className="px-5 pb-3.5 -mt-9 flex items-end justify-between relative z-10">
                      <div
                        onClick={() => isOwner && iconInputRef.current?.click()}
                        className={`relative h-20 w-20 rounded-2xl border-4 border-card-bg bg-surf2 shadow-xl overflow-hidden group/avatar flex items-center justify-center shrink-0 ${
                          isOwner ? "cursor-pointer" : "cursor-default"
                        }`}
                      >
                        {iconPreview ? (
                          <img
                            src={iconPreview}
                            alt="Ícone da guilda"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-acc/20 to-acc/5 text-acc">
                            <span className="font-display text-2xl font-bold tracking-wider">
                              {getInitials(name)}
                            </span>
                          </div>
                        )}

                        {isOwner && (
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/avatar:opacity-100 flex flex-col items-center justify-center gap-1 text-white transition-opacity">
                            <Camera size={18} />
                            <span className="text-[9px] font-bold uppercase tracking-wider">
                              {iconPreview ? "Trocar" : "Ícone"}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mb-1 text-right">
                        <div className="font-display font-bold text-sm text-txt drop-shadow">
                          {name.trim() || "Nome da Guilda"}
                        </div>
                        <div className="text-[11px] text-mut/80">
                          ID: {guild.guildId.slice(0, 14)}...
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Campos de Nome e Descrição */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="guild-name-input" className="text-xs font-semibold uppercase tracking-wider text-mut">
                        Nome da Guilda <span className="text-acc">*</span>
                      </Label>
                      <span className="font-mono text-[11px] text-mut/60">{name.length}/100</span>
                    </div>
                    <Input
                      id="guild-name-input"
                      value={name}
                      maxLength={100}
                      disabled={!isOwner}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Minha Comunidade"
                      className="dark:bg-white/[0.03] bg-card-bg border border-bd-subtle rounded-xl px-3.5 py-2.5 text-sm text-txt focus:border-acc/50 focus:bg-card-bg focus:ring-1 focus:ring-acc/30 hover:border-bd transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="guild-desc-input" className="text-xs font-semibold uppercase tracking-wider text-mut">
                        Descrição da Comunidade
                      </Label>
                      <span className="font-mono text-[11px] text-mut/60">{description.length}/280</span>
                    </div>
                    <Textarea
                      id="guild-desc-input"
                      value={description}
                      maxLength={280}
                      rows={3}
                      disabled={!isOwner}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Descreva o propósito da comunidade..."
                      className="dark:bg-white/[0.03] bg-card-bg border border-bd-subtle rounded-xl px-3.5 py-2.5 text-sm text-txt focus:border-acc/50 focus:bg-card-bg focus:ring-1 focus:ring-acc/30 hover:border-bd transition-all resize-none"
                    />
                  </div>
                </div>

                {/* Botão de Salvar Overview */}
                {isOwner && (
                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      disabled={savingOverview || !name.trim()}
                      onClick={handleSaveOverview}
                      className="cursor-pointer rounded-xl bg-acc text-bg font-semibold px-6 py-2.5 shadow-lg shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all flex items-center gap-2"
                    >
                      {savingOverview ? "Salvando..." : "Salvar Alterações"}
                    </Button>
                  </div>
                )}

                {/* Zona de Perigo (Exclusão da Guilda) */}
                {isOwner && (
                  <div className="mt-8 pt-6 border-t border-bd-subtle space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-red-400">
                      Zona de Perigo
                    </h3>
                    <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/[0.04] flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-txt">Excluir este servidor</div>
                        <div className="text-xs text-mut/80 mt-0.5">
                          Essa ação é irreversível. Todos os canais, mensagens e permissões serão apagados.
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="cursor-pointer shrink-0 rounded-xl bg-red-500/20 border border-red-500/30 text-red-300 hover:bg-red-500/30 active:scale-95 transition-all text-xs font-medium px-4 py-2"
                      >
                        Excluir Guilda
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── ABA 2: CARGOS & PERMISSÕES ─────────────────────────── */}
            {activeTab === "roles" && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 min-h-[380px]">
                {/* Coluna da Esquerda: Lista de Cargos */}
                <div className="md:col-span-4 border-r border-bd-subtle pr-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-mut">
                      Cargos ({roles.length})
                    </span>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={handleCreateRole}
                        className="cursor-pointer text-xs font-semibold text-acc hover:underline flex items-center gap-1"
                      >
                        <Plus size={14} weight="bold" /> Criar Cargo
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 max-h-[320px] overflow-y-auto scrollbar-thin">
                    {loadingRoles ? (
                      <div className="text-xs text-mut py-4 text-center">Carregando cargos...</div>
                    ) : roles.length === 0 ? (
                      <div className="text-xs text-mut py-6 text-center border border-dashed border-bd-subtle rounded-xl">
                        Nenhum cargo criado ainda.
                      </div>
                    ) : (
                      roles.map((r, index) => {
                        const isSelected = selectedRoleId === r.id;
                        return (
                          <div
                            key={r.id}
                            onClick={() => selectRole(r)}
                            className={`group cursor-pointer flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all ${
                              isSelected
                                ? "dark:bg-white/[0.08] bg-black/[0.06] text-txt font-semibold border border-bd-subtle"
                                : "text-mut dark:hover:bg-white/[0.03] hover:bg-black/[0.04] hover:text-txt"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: r.color || "#0FB9A8" }}
                              />
                              <span className="truncate">{r.name}</span>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {isOwner && (
                                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    disabled={index === 0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMoveRole(index, "up");
                                    }}
                                    className={`p-1 rounded hover:bg-white/[0.1] text-mut hover:text-txt transition-all ${
                                      index === 0 ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
                                    }`}
                                    title="Subir prioridade do cargo"
                                    aria-label={`Subir ${r.name}`}
                                  >
                                    <CaretUp size={12} weight="bold" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={index === roles.length - 1}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMoveRole(index, "down");
                                    }}
                                    className={`p-1 rounded hover:bg-white/[0.1] text-mut hover:text-txt transition-all ${
                                      index === roles.length - 1 ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
                                    }`}
                                    title="Descer prioridade do cargo"
                                    aria-label={`Descer ${r.name}`}
                                  >
                                    <CaretDown size={12} weight="bold" />
                                  </button>
                                </div>
                              )}
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteRole(r.id);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-mut hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                                  title="Excluir cargo"
                                >
                                  <Trash size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Coluna da Direita: Editor do Cargo Selecionado */}
                <div className="md:col-span-8 space-y-5">
                  {selectedRoleId ? (
                    <>
                      <div className="space-y-4">
                        {/* Nome do cargo */}
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold uppercase tracking-wider text-mut">
                            Nome do Cargo
                          </Label>
                          <Input
                            value={roleName}
                            disabled={!isOwner}
                            onChange={(e) => setRoleName(e.target.value)}
                            className="dark:bg-white/[0.03] bg-card-bg border border-bd-subtle rounded-xl px-3.5 py-2 text-sm text-txt focus:border-acc/50 focus:bg-card-bg hover:border-bd transition-all"
                          />
                        </div>

                        {/* Cor do Cargo */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold uppercase tracking-wider text-mut">
                            Cor do Cargo
                          </Label>
                          <div className="flex items-center gap-2 flex-wrap">
                            {PRESET_COLORS.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                disabled={!isOwner}
                                onClick={() => setRoleColor(hex)}
                                className={`w-7 h-7 rounded-lg transition-transform ${
                                  roleColor === hex
                                    ? "scale-110 ring-2 ring-white shadow-lg"
                                    : "hover:scale-105 opacity-80"
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                            <div className="flex items-center gap-1.5 ml-2">
                              <input
                                type="color"
                                disabled={!isOwner}
                                value={roleColor}
                                onChange={(e) => setRoleColor(e.target.value)}
                                className="w-7 h-7 rounded-lg bg-transparent cursor-pointer border-0"
                              />
                              <span className="font-mono text-xs text-mut">{roleColor}</span>
                            </div>
                          </div>
                        </div>

                        {/* Hoist Toggle */}
                        <div className="p-3 rounded-xl dark:bg-white/[0.02] bg-surf/40 border border-bd-subtle flex items-center justify-between">
                          <div>
                            <div className="text-xs font-semibold text-txt">Exibir cargo separadamente</div>
                            <div className="text-[11px] text-mut/70">
                              Agrupa os membros deste cargo em destaque na lista de membros.
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            disabled={!isOwner}
                            checked={roleIsHoisted}
                            onChange={(e) => setRoleIsHoisted(e.target.checked)}
                            className="w-4 h-4 rounded text-acc cursor-pointer accent-acc"
                          />
                        </div>

                        {/* Permissões Granulares */}
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold uppercase tracking-wider text-mut">
                            Permissões do Cargo
                          </Label>
                          <div className="space-y-2 max-h-[220px] overflow-y-auto scrollbar-thin pr-1">
                            {AVAILABLE_PERMISSIONS.map((perm) => {
                              const checked = rolePermissions.includes(perm.id);
                              return (
                                <div
                                  key={perm.id}
                                  onClick={() => isOwner && togglePermission(perm.id)}
                                  className={`p-2.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                                    isOwner ? "cursor-pointer" : "cursor-default"
                                  } ${
                                    checked
                                      ? "bg-acc/5 border-acc/30 text-txt"
                                      : "dark:bg-white/[0.01] bg-card-bg/60 border border-bd-subtle text-mut hover:border-bd"
                                  }`}
                                >
                                  <div>
                                    <div className="text-xs font-semibold text-txt">{perm.name}</div>
                                    <div className="text-[11px] text-mut/70">{perm.desc}</div>
                                  </div>
                                  <input
                                    type="checkbox"
                                    disabled={!isOwner}
                                    checked={checked}
                                    onChange={() => {}}
                                    className="mt-0.5 w-4 h-4 rounded text-acc cursor-pointer accent-acc shrink-0"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Ações do Cargo */}
                      {isOwner && (
                        <div className="flex items-center justify-between pt-3 border-t border-bd-subtle">
                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => selectedRoleId && handleDeleteRole(selectedRoleId)}
                            className="cursor-pointer rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 hover:bg-red-500/20 text-xs px-3 py-1.5"
                          >
                            Excluir Cargo
                          </Button>
                          <Button
                            type="button"
                            disabled={savingRole}
                            onClick={handleSaveRole}
                            className="cursor-pointer rounded-xl bg-acc text-bg font-semibold text-xs px-5 py-2 shadow-md shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all"
                          >
                            {savingRole ? "Salvando..." : "Salvar Cargo"}
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-mut text-xs py-12">
                      <ShieldCheck size={36} className="text-mut/40 mb-2" />
                      Selecione um cargo à esquerda para editar permissões.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── ABA 3: MEMBROS & APELIDOS ───────────────────────────── */}
            {activeTab === "members" && (
              <div className="space-y-5">
                {/* Card de Configuração do Próprio Apelido no Servidor */}
                <div className="p-4 rounded-xl border border-bd-subtle dark:bg-white/[0.02] bg-surf/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-acc">
                        Seu Apelido nesta Guilda
                      </h4>
                      <p className="text-xs text-mut/70 mt-0.5">
                        Define como seu nome aparece apenas dentro de {guild.name}. Se vazio, seu apelido global será exibido.
                      </p>
                    </div>
                    {nicknameMessage && (
                      <span className="text-xs font-medium text-acc bg-acc/10 border border-acc/20 px-2.5 py-1 rounded-lg animate-in fade-in">
                        {nicknameMessage}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Input
                      value={myGuildNickname}
                      maxLength={32}
                      onChange={(e) => setMyGuildNickname(e.target.value)}
                      placeholder="Apelido exclusivo para esta guilda"
                      className="dark:bg-white/[0.03] bg-card-bg border border-bd-subtle rounded-xl px-3.5 py-2 text-xs text-txt focus:border-acc/50 focus:bg-card-bg focus:ring-1 focus:ring-acc/30 hover:border-bd transition-all flex-1"
                    />
                    <Button
                      type="button"
                      disabled={savingNickname}
                      onClick={handleSaveGuildNickname}
                      className="cursor-pointer shrink-0 rounded-xl bg-acc text-bg font-semibold text-xs px-4 py-2 shadow-md shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all"
                    >
                      {savingNickname ? "Salvando..." : "Salvar Apelido"}
                    </Button>
                    {myGuildNickname && (
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={savingNickname}
                        onClick={async () => {
                          setMyGuildNickname("");
                          await echoApi.setGuildMemberNickname(guild.guildId, null);
                          if (myUserId) {
                            useSyncStore.getState().setMemberGuildNickname(guild.guildId, myUserId, null);
                          }
                          setNicknameMessage("Apelido redefinido para o padrão global.");
                          loadMembers();
                          setTimeout(() => setNicknameMessage(null), 3000);
                        }}
                        className="cursor-pointer shrink-0 rounded-xl border border-bd-subtle text-xs text-mut hover:text-txt dark:hover:bg-white/[0.04] hover:bg-surf px-3 py-2"
                        title="Redefinir para o padrão global"
                      >
                        Redefinir
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-mut">
                  <span>Membros da Comunidade</span>
                  <span className="text-[11px] font-normal lowercase text-mut/60">
                    Cargos e apelidos locais registrados
                  </span>
                </div>

                {loadingMembers ? (
                  <div className="text-xs text-mut py-6 text-center">Carregando membros...</div>
                ) : (
                  <div className="space-y-2">
                    {/* Lista membros mapeados */}
                    {membersData?.memberProfiles && membersData.memberProfiles.length > 0 ? (
                      membersData.memberProfiles.map((mp) => {
                        const userRoles = (membersData.memberRoles || [])
                          .filter((mr) => mr.userId === mp.userId)
                          .map((mr) => (membersData.roles || []).find((r) => r.id === mr.roleId))
                          .filter(Boolean) as GuildRole[];

                        return (
                          <div
                            key={mp.userId}
                            className="p-3 rounded-xl border border-bd-subtle dark:bg-white/[0.02] bg-card-bg flex items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl dark:bg-[#161c28] bg-surf2 border border-bd-subtle flex items-center justify-center font-bold text-xs text-acc shrink-0">
                                {mp.nickname ? mp.nickname[0].toUpperCase() : mp.userId[1]?.toUpperCase() || "U"}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-txt flex items-center gap-2">
                                  <span>{mp.nickname || mp.userId.replace(/^@/, "").split(":")[0]}</span>
                                  {mp.userId === guild.createdBy && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-medium">
                                      Dono
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-mut/60 truncate">
                                  @{mp.userId.replace(/^@/, "").split(":")[0]}
                                </div>
                              </div>
                            </div>

                            {/* Badges de Cargos */}
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {userRoles.map((role) => (
                                <span
                                  key={role.id}
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1"
                                  style={{
                                    backgroundColor: `${role.color || "#0FB9A8"}20`,
                                    color: role.color || "#0FB9A8",
                                    border: `1px solid ${role.color || "#0FB9A8"}40`,
                                  }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: role.color || "#0FB9A8" }}
                                  />
                                  {role.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-6 text-center text-xs text-mut border border-dashed border-bd-subtle rounded-xl">
                        Nenhum perfil específico registrado para esta guilda. Novos membros sincronizarão automaticamente.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── ABA 4: CONVITES ATIVOS ──────────────────────────────── */}
            {activeTab === "invites" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-mut">
                      Links de Convite Ativos
                    </h3>
                    <p className="text-xs text-mut/70 mt-0.5">
                      Qualquer pessoa com estes links pode entrar no seu servidor pelo navegador ou pelo Echo.
                    </p>
                  </div>
                  {isOwner && (
                    <Button
                      type="button"
                      disabled={creatingInvite}
                      onClick={handleCreateNewInvite}
                      className="cursor-pointer rounded-xl bg-acc text-bg font-semibold text-xs px-3.5 py-2 shadow-md shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all flex items-center gap-1.5"
                    >
                      <UserPlus size={14} weight="bold" />
                      {creatingInvite ? "Gerando..." : "Novo Convite"}
                    </Button>
                  )}
                </div>

                <div className="space-y-3">
                  {loadingInvites ? (
                    <div className="text-xs text-mut py-6 text-center">Carregando convites...</div>
                  ) : invites.length === 0 ? (
                    <div className="text-xs text-mut py-8 text-center border border-dashed border-bd-subtle rounded-xl">
                      Nenhum link de convite ativo encontrado. Clique acima para gerar um!
                    </div>
                  ) : (
                    invites.map((inv) => {
                      const isCopied = copiedCode === inv.code;
                      const isExpanded = Boolean(expandedInvites[inv.id]);
                      const usagesCount = inv.usages ? inv.usages.length : inv.usesCount;

                      const formatDate = (dateStr: string) => {
                        try {
                          return new Date(dateStr).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          });
                        } catch {
                          return dateStr;
                        }
                      };

                      const formatDateTime = (dateStr: string) => {
                        try {
                          const d = new Date(dateStr);
                          return `${d.toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "short",
                          })} às ${d.toLocaleTimeString("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`;
                        } catch {
                          return dateStr;
                        }
                      };

                      return (
                        <div
                          key={inv.id}
                          className="rounded-xl border border-bd-subtle dark:bg-white/[0.02] bg-card-bg overflow-hidden transition-all shadow-sm"
                        >
                          {/* Top Header do Convite */}
                          <div className="p-3.5 flex items-start justify-between gap-4">
                            <div className="min-w-0 space-y-2 flex-1">
                              {/* Código e Limites */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-xs text-acc font-semibold px-2 py-0.5 rounded bg-acc/10 border border-acc/20 select-all">
                                  {inv.code}
                                </span>
                                <span className="text-[10px] font-normal px-2 py-0.5 rounded dark:bg-white/[0.06] bg-black/[0.06] text-mut">
                                  {usagesCount} {usagesCount === 1 ? "uso" : "usos"}
                                  {inv.maxUses ? ` / máx ${inv.maxUses}` : ""}
                                </span>
                                {inv.expiresAt && (
                                  <span className="text-[10px] text-mut/80 flex items-center gap-1">
                                    <Clock size={11} /> Expira em {formatDate(inv.expiresAt)}
                                  </span>
                                )}
                              </div>

                              {/* URL do Convite */}
                              <div className="text-[11px] text-mut/80 font-mono truncate select-all">
                                {inv.url}
                              </div>

                              {/* Tracking: Criado por */}
                              <div className="flex items-center gap-2 pt-1 text-xs text-mut flex-wrap">
                                <span className="text-[11px] text-mut/70">Criado por:</span>
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {inv.creator?.avatarUrl ? (
                                    <MxcImage
                                      mxcUrl={inv.creator.avatarUrl}
                                      alt={inv.creator.name || inv.creatorId || "Criador"}
                                      className="w-5 h-5 rounded-full object-cover shrink-0 border border-bd-subtle"
                                      width={20}
                                      height={20}
                                    />
                                  ) : (
                                    <div className="w-5 h-5 rounded-full dark:bg-white/[0.08] bg-black/[0.06] text-[10px] font-bold text-acc flex items-center justify-center shrink-0">
                                      {inv.creator?.name
                                        ? inv.creator.name[0].toUpperCase()
                                        : (inv.creatorId ? inv.creatorId.replace(/^@/, "")[0]?.toUpperCase() : "U")}
                                    </div>
                                  )}
                                  <span className="font-medium text-txt truncate">
                                    {inv.creator?.name || (inv.creatorId ? inv.creatorId.replace(/^@/, "").split(":")[0] : "Criador")}
                                  </span>
                                  <span className="text-[11px] text-mut/60 truncate">
                                    ({inv.creator?.username ? `@${inv.creator.username}` : (inv.creatorId || "@desconhecido")})
                                  </span>
                                </div>
                                <span className="text-[11px] text-mut/50">•</span>
                                <span className="text-[11px] text-mut/70">{formatDate(inv.createdAt)}</span>
                              </div>
                            </div>

                            {/* Ações: Copiar / Excluir */}
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleCopyInvite(inv.url, inv.code)}
                                className="cursor-pointer px-3 py-1.5 rounded-xl dark:bg-white/[0.06] bg-surf hover:bg-surf2 text-txt text-xs font-medium flex items-center gap-1.5 active:scale-95 transition-all border border-bd-subtle"
                              >
                                {isCopied ? (
                                  <>
                                    <Check size={13} className="text-acc" /> Copiado
                                  </>
                                ) : (
                                  <>
                                    <Copy size={13} /> Copiar
                                  </>
                                )}
                              </button>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteInvite(inv.id)}
                                  className="cursor-pointer p-1.5 rounded-xl text-mut hover:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all"
                                  title="Revogar convite"
                                >
                                  <Trash size={15} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Tracking: Membros que Aceitaram o Convite */}
                          <div className="border-t border-bd-subtle dark:bg-white/[0.01] bg-surf/20">
                            <button
                              type="button"
                              onClick={() => toggleExpandedInvite(inv.id)}
                              className="cursor-pointer w-full px-3.5 py-2 flex items-center justify-between text-xs font-medium text-mut hover:text-txt dark:hover:bg-white/[0.03] hover:bg-surf/40 transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <UserCheck size={14} className="text-acc" />
                                <span>Membros que aceitaram</span>
                                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-acc/10 text-acc">
                                  {inv.usages?.length || 0}
                                </span>
                              </div>
                              {isExpanded ? <CaretUp size={14} /> : <CaretDown size={14} />}
                            </button>

                            {isExpanded && (
                              <div className="px-3.5 pb-3 pt-1 space-y-1.5 border-t border-bd-subtle/50">
                                {inv.usages && inv.usages.length > 0 ? (
                                  inv.usages.map((usage) => (
                                    <div
                                      key={usage.id}
                                      className="flex items-center justify-between p-2 rounded-lg dark:bg-white/[0.02] bg-surf/30 text-xs"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        {usage.user?.avatarUrl ? (
                                          <MxcImage
                                            mxcUrl={usage.user.avatarUrl}
                                            alt={usage.user.name || usage.userId || "Membro"}
                                            className="w-6 h-6 rounded-full object-cover shrink-0 border border-bd-subtle"
                                            width={24}
                                            height={24}
                                          />
                                        ) : (
                                          <div className="w-6 h-6 rounded-full dark:bg-white/[0.08] bg-black/[0.06] text-[10px] font-bold text-acc flex items-center justify-center shrink-0">
                                            {usage.user?.name
                                              ? usage.user.name[0].toUpperCase()
                                              : (usage.userId ? usage.userId.replace(/^@/, "")[0]?.toUpperCase() : "U")}
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <div className="font-medium text-txt truncate">
                                            {usage.user?.name || (usage.userId ? usage.userId.replace(/^@/, "").split(":")[0] : "Membro")}
                                          </div>
                                          <div className="text-[10px] text-mut/70 truncate">
                                            {usage.user?.username ? `@${usage.user.username}` : (usage.userId || "")}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="text-[11px] text-mut/80 shrink-0 flex items-center gap-1 font-mono">
                                        <Clock size={11} className="text-mut/60" />
                                        {formatDateTime(usage.usedAt)}
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-center py-3 text-xs text-mut/70 italic">
                                    Nenhum membro utilizou este link até o momento.
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ── ABA 5: EMOJIS CUSTOMIZADOS DO SERVIDOR ──────────────── */}
            {activeTab === "emojis" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-bd-subtle">
                  <div>
                    <h3 className="font-display text-sm font-bold text-txt">
                      Emojis da Comunidade ({guildEmojis.length})
                    </h3>
                    <p className="text-xs text-mut/80 mt-0.5">
                      Adicione emojis exclusivos para os membros usarem no chat deste servidor.
                    </p>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setAddEmojiOpen(!addEmojiOpen)}
                      className="cursor-pointer px-3.5 py-1.5 rounded-xl bg-acc text-bg font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all"
                    >
                      <Plus size={14} weight="bold" />
                      <span>Novo Emoji</span>
                    </button>
                  )}
                </div>

                {/* Formulário de Criação de Emoji */}
                {addEmojiOpen && (
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3.5 animate-in fade-in-0 duration-150">
                    <div className="text-xs font-semibold uppercase tracking-wider text-mut">
                      Adicionar Emoji Customizado
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-mut">
                          Nome do Emoji (Shortcode)
                        </Label>
                        <Input
                          placeholder="ex: echo_hype"
                          value={newEmojiName}
                          onChange={(e) =>
                            setNewEmojiName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))
                          }
                          className="dark:bg-white/[0.03] bg-card-bg border border-bd-subtle rounded-xl px-3.5 py-2 text-xs text-txt"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-mut">
                          URL da Imagem
                        </Label>
                        <Input
                          placeholder="https://.../emoji.png ou svg"
                          value={newEmojiUrl}
                          onChange={(e) => setNewEmojiUrl(e.target.value)}
                          className="dark:bg-white/[0.03] bg-card-bg border border-bd-subtle rounded-xl px-3.5 py-2 text-xs text-txt"
                        />
                      </div>
                    </div>

                    {/* Sugestões Rápidas de Emojis */}
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <span className="text-[11px] text-mut font-medium">Sugestões rápidas:</span>
                      {PRESET_EMOJI_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.name}
                          type="button"
                          onClick={() => {
                            setNewEmojiName(tpl.name);
                            setNewEmojiUrl(tpl.url);
                          }}
                          className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-xs text-mut hover:text-txt transition-all"
                        >
                          <img src={tpl.url} alt={tpl.name} className="w-3.5 h-3.5 object-contain" />
                          <span>:{tpl.name}:</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => {
                          setAddEmojiOpen(false);
                          setNewEmojiName("");
                          setNewEmojiUrl("");
                        }}
                        className="cursor-pointer px-3 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-mut hover:text-txt"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={!newEmojiName.trim() || !newEmojiUrl.trim()}
                        onClick={handleSaveEmoji}
                        className="cursor-pointer px-3.5 py-1.5 rounded-xl bg-acc text-bg text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-acc-press transition-all flex items-center gap-1"
                      >
                        <Check size={13} weight="bold" />
                        <span>Salvar Emoji</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Grade de Emojis Cadastrados */}
                {guildEmojis.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-bd-subtle rounded-2xl flex flex-col items-center justify-center p-6">
                    <Smiley size={36} className="text-mut/40 mb-2" />
                    <p className="text-sm font-semibold text-txt">Nenhum emoji customizado ainda</p>
                    <p className="text-xs text-mut/80 mt-1 max-w-sm">
                      Dê uma identidade única ao seu servidor adicionando emojis personalizados para a comunidade!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {guildEmojis.map((emoji) => (
                      <div
                        key={emoji.id}
                        className="group relative flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.12] transition-all"
                      >
                        <img
                          src={emoji.url}
                          alt={emoji.name}
                          className="w-8 h-8 rounded-lg object-contain bg-black/40 p-1 border border-white/[0.06] shrink-0"
                        />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-xs font-semibold text-txt truncate">
                            :{emoji.name}:
                          </span>
                          <span className="text-[10px] text-mut/60 font-mono">
                            Guild Emoji
                          </span>
                        </div>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => removeGuildEmoji(guild.guildId, emoji.id)}
                            title="Excluir emoji"
                            className="cursor-pointer opacity-0 group-hover:opacity-100 p-1 rounded-lg text-mut hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0"
                          >
                            <Trash size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Hidden inputs para arquivos de imagem */}
          <input
            ref={iconInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleIconSelected}
          />
          <input
            ref={bannerInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleBannerSelected}
          />
        </DialogContent>
      </Dialog>

      {/* Image Cropper Modals */}
      {rawIconUrl && (
        <ImageEditor
          open={iconEditorOpen}
          imageSrc={rawIconUrl}
          title="Ajustar Ícone da Guilda"
          aspect={1}
          outputWidth={512}
          outputHeight={512}
          onClose={() => setIconEditorOpen(false)}
          onConfirm={handleIconConfirm}
        />
      )}
      {rawBannerUrl && (
        <ImageEditor
          open={bannerEditorOpen}
          imageSrc={rawBannerUrl}
          title="Ajustar Banner da Guilda"
          aspect={16 / 9}
          outputWidth={1280}
          outputHeight={720}
          onClose={() => setBannerEditorOpen(false)}
          onConfirm={handleBannerConfirm}
        />
      )}

      {/* Dialog de Confirmação de Exclusão */}
      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent
          showCloseButton={false}
          className="w-full sm:max-w-[400px] rounded-2xl border border-red-500/30 bg-card-bg p-6 shadow-2xl text-txt gap-4"
        >
          <div className="flex items-center gap-3 text-red-400">
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20">
              <WarningCircle size={24} weight="bold" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-txt">Excluir Guilda</DialogTitle>
              <DialogDescription className="text-xs text-mut/80 mt-0.5">
                Essa ação é permanente e irreversível.
              </DialogDescription>
            </div>
          </div>
          <p className="text-xs text-mut leading-relaxed">
            Tem certeza absoluta de que deseja excluir permanentemente a guilda{" "}
            <strong className="text-txt">{guild.name}</strong>? Todas as salas, cargos e mensagens serão perdidos.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={deletingGuild}
              onClick={() => setConfirmDeleteOpen(false)}
              className="cursor-pointer flex-1 rounded-xl border border-bd-subtle dark:bg-white/[0.03] bg-surf/50 text-txt hover:bg-surf hover:border-bd active:scale-95 transition-all"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingGuild}
              onClick={handleDeleteGuild}
              className="cursor-pointer flex-1 rounded-xl bg-red-500 text-white font-semibold hover:bg-red-600 active:scale-95"
            >
              {deletingGuild ? "Excluindo..." : "Sim, Excluir"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
