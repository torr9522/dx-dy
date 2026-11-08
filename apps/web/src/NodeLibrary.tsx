import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Copy,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  NodeGroup,
  NodeRecord,
  NodeDeleteImpact,
} from "../../../packages/shared/schema";
import { api } from "./api";
import { nodeMatches } from "./fields";
import {
  SelectedNodesDialog,
  SelectionMaster,
  shouldToggleRow,
  useNodeSelection,
} from "./nodeSelection";
import { QueuedSwitch } from "./QueuedSwitch";

const protocols = ["vless", "vmess", "trojan", "ss", "hysteria2", "tuic"];
const protocolLabel = (value: string) =>
  value === "ss"
    ? "Shadowsocks"
    : value === "hysteria2"
      ? "Hysteria2"
      : value.toUpperCase();
type Confirm = (value: {
  title: string;
  text: string;
  successMessage?: string;
  confirmLabel?: string;
  run: () => Promise<void | string>;
}) => void;

function LibraryModal({
  open,
  close,
  title,
  description,
  children,
}: React.PropsWithChildren<{
  open: boolean;
  close: () => void;
  title: string;
  description: string;
}>) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => !value && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal collection-modal">
          <div className="modal-head">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>{description}</Dialog.Description>
            </div>
            <Dialog.Close className="icon-button" aria-label="关闭">
              <X size={18} />
            </Dialog.Close>
          </div>
          <div className="modal-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Filters({
  nodes,
  search,
  setSearch,
  protocol,
  setProtocol,
  tag,
  setTag,
  status,
  setStatus,
  searchLabel,
}: {
  nodes: NodeRecord[];
  search: string;
  setSearch: (value: string) => void;
  protocol: string;
  setProtocol: (value: string) => void;
  tag: string;
  setTag: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  searchLabel: string;
}) {
  const tags = useMemo(
    () => [...new Set(nodes.flatMap((node) => node.tags))].sort(),
    [nodes],
  );
  return (
    <div className="node-filters">
      <label className="search">
        <Search size={16} />
        <input
          aria-label={searchLabel}
          placeholder="搜索名称、服务器或标签…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <select
        aria-label={`${searchLabel}协议`}
        value={protocol}
        onChange={(e) => setProtocol(e.target.value)}
      >
        <option value="">所有协议</option>
        {protocols.map((item) => (
          <option key={item} value={item}>
            {protocolLabel(item)}
          </option>
        ))}
      </select>
      <select
        aria-label={`${searchLabel}标签`}
        value={tag}
        onChange={(e) => setTag(e.target.value)}
      >
        <option value="">所有标签</option>
        {tags.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <select
        aria-label={`${searchLabel}状态`}
        value={status}
        onChange={(e) => setStatus(e.target.value)}
      >
        <option value="">所有状态</option>
        <option value="enabled">启用</option>
        <option value="disabled">禁用</option>
      </select>
    </div>
  );
}

export function NodeLibrary({
  nodes,
  groups,
  activeGroupId,
  setActiveGroupId,
  refresh,
  notify,
  copy,
  edit,
  confirm,
}: {
  nodes: NodeRecord[];
  groups: NodeGroup[];
  activeGroupId: number | null;
  setActiveGroupId: (id: number | null) => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
  copy: (value: string) => Promise<void>;
  edit: (node: NodeRecord) => void;
  confirm: Confirm;
}) {
  const [groupEditor, setGroupEditor] = useState<NodeGroup | "new" | null>(
    null,
  );
  const [groupName, setGroupName] = useState("");
  const [copyOpen, setCopyOpen] = useState(false);
  const [sourceGroupId, setSourceGroupId] = useState<number | null>(null);
  const copySelection = useNodeSelection();
  const [groupBusy, setGroupBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [protocol, setProtocol] = useState("");
  const [tag, setTag] = useState("");
  const [status, setStatus] = useState("");
  const selection = useNodeSelection();
  const [reviewOpen, setReviewOpen] = useState(false);
  const activeGroup = useMemo(
    () => groups.find((item) => item.id === activeGroupId) || null,
    [activeGroupId, groups],
  );
  const groupNodes = useMemo(
    () =>
      activeGroupId === null
        ? []
        : nodes.filter((node) => node.group_id === activeGroupId),
    [activeGroupId, nodes],
  );
  const source = groupNodes;
  const visible = useMemo(
    () =>
      source.filter((node) => nodeMatches(node, search, protocol, tag, status)),
    [protocol, search, source, status, tag],
  );
  const visibleIds = useMemo(() => visible.map((node) => node.id), [visible]);
  const editGroup = (group: NodeGroup | "new") => {
    setGroupEditor(group);
    setGroupName(group === "new" ? "" : group.name);
  };
  const targetKeys = useMemo(
    () => new Set(groupNodes.map((node) => node.semantic_key)),
    [groupNodes],
  );
  const copyCandidates = useMemo(
    () => nodes.filter((node) => node.group_id === sourceGroupId),
    [nodes, sourceGroupId],
  );
  const copyDisabled = (node: NodeRecord) => targetKeys.has(node.semantic_key);
  useEffect(() => {
    selection.clearAll();
  }, [activeGroupId]);
  const resetFilters = () => {
    selection.resetAnchor();
    setSearch("");
    setProtocol("");
    setTag("");
    setStatus("");
  };
  useEffect(() => {
    const existing = new Set(nodes.map((node) => node.id));
    const retained = selection.selectedIds.filter((id) => existing.has(id));
    if (retained.length !== selection.selectedCount)
      selection.replace(retained);
  }, [
    nodes,
    selection.selectedIds,
    selection.selectedCount,
    selection.replace,
  ]);

  const deleteGroup = async (group: NodeGroup) => {
    try {
      const impact = await api<NodeDeleteImpact & { groupName: string }>(
        `/node-groups/${group.id}/delete-impact`,
      );
      const remove = async (confirmed: boolean) => {
        const result = await api<NodeDeleteImpact & { deleted: number }>(
          `/node-groups/${group.id}`,
          "DELETE",
          { confirm: confirmed },
        );
        if (activeGroupId === group.id)
          setActiveGroupId(
            groups.find((candidate) => candidate.id !== group.id)?.id ?? null,
          );
        await refresh();
        return `已删除分组及 ${result.deleted} 个节点，并从 ${result.subscriptionCount} 个订阅中移除 ${result.relationshipCount} 条引用`;
      };
      if (!impact.nodeCount) {
        notify(await remove(false));
        return;
      }
      const names = impact.subscriptions.slice(0, 4).map((item) => item.name);
      confirm({
        title: "删除分组",
        text: `分组：${impact.groupName}。分组内 Global Nodes：${impact.nodeCount}。受影响订阅：${impact.subscriptionCount}。将移除订阅节点引用：${impact.relationshipCount}。${names.length ? `受影响订阅名称：${names.join("、")}${impact.subscriptionCount > names.length ? `，另 ${impact.subscriptionCount - names.length} 个` : ""}。` : ""}删除分组后，该分组及其全部节点将被永久删除。这些节点也会从正在使用它们的订阅中自动移除。订阅本身、订阅链接、Token、启用状态、所有 Local Nodes 和其他分组不受影响。影响统计为预览，执行时将按实际状态重新计算。`,
        confirmLabel: "删除分组及其全部节点",
        run: () => remove(true),
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : "无法删除分组");
    }
  };
  const deleteNodes = async (selectedNodes: NodeRecord[]) => {
    const count = selectedNodes.length;
    let impact: NodeDeleteImpact;
    try {
      impact = await api<NodeDeleteImpact>("/nodes/delete-impact", "POST", {
        node_ids: selectedNodes.map((node) => node.id),
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : "无法获取删除影响");
      return;
    }
    const names = impact.subscriptions.slice(0, 4).map((item) => item.name);
    confirm({
      title: count === 1 ? "删除节点" : `删除已选（${count}）`,
      text: `${count === 1 ? `将永久删除节点库中的节点“${selectedNodes[0].name}”。` : `将永久删除节点库中已选择的 ${count} 个节点。`}${
        impact.subscriptionCount
          ? `其中 ${impact.referencedNodeCount} 个节点正在被 ${impact.subscriptionCount} 个订阅使用，将自动移除 ${impact.relationshipCount} 条订阅节点引用。受影响订阅：${names.join("、")}${impact.subscriptionCount > names.length ? `，+ ${impact.subscriptionCount - names.length} 个` : ""}。订阅本身、Token / URL、启用状态及其它 Global / Local 节点保持不变。`
          : ""
      }`,
      confirmLabel: impact.subscriptionCount
        ? "删除节点并从订阅移除"
        : "删除节点",
      run: async () => {
        const result =
          count === 1
            ? await api<NodeDeleteImpact & { deleted: number }>(
                `/nodes/${selectedNodes[0].id}`,
                "DELETE",
                { confirm: true },
              )
            : await api<NodeDeleteImpact & { deleted: number }>(
                "/nodes/batch-delete",
                "POST",
                {
                  node_ids: selectedNodes.map((node) => node.id),
                  confirm: true,
                },
              );
        for (const node of selectedNodes) selection.removeOne(node.id);
        await refresh();
        return result.subscriptionCount
          ? `已删除 ${result.deleted} 个节点，并从 ${result.subscriptionCount} 个订阅中移除 ${result.relationshipCount} 条引用`
          : `已删除 ${result.deleted} 个节点`;
      },
    });
  };

  return (
    <div className="node-library card">
      <aside className="collection-sidebar" aria-label="节点库导航">
        <div className="master-pool">
          <small>节点分组</small>
          <button className="new-collection" onClick={() => editGroup("new")}>
            <Plus size={14} /> 新建分组
          </button>
          {groups.map((group) => (
            <div className="collection-nav-row group-nav-row" key={group.id}>
              <button
                className={activeGroupId === group.id ? "active" : ""}
                onClick={() => {
                  setActiveGroupId(group.id);
                  resetFilters();
                }}
              >
                <span>
                  <strong>{group.name}</strong>
                </span>
                <b>{group.node_count}</b>
              </button>
              <button
                className="icon-button"
                aria-label={`编辑分组 ${group.name}`}
                onClick={() => editGroup(group)}
              >
                <Pencil size={14} />
              </button>
              <button
                className="icon-button"
                aria-label={`删除分组 ${group.name}`}
                title={group.node_count ? "删除分组及其全部节点" : "删除空分组"}
                onClick={() => deleteGroup(group)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {!groups.length && (
            <p className="notice">创建第一个分组后开始添加节点。</p>
          )}
        </div>
      </aside>
      <section className="node-library-main">
        <div className="node-view-heading">
          <div>
            <h2>{activeGroup?.name || "暂无分组"}</h2>
            <p>Global Node Library · 当前分组内节点</p>
          </div>
          {activeGroup && (
            <button
              disabled={groups.length < 2}
              onClick={() => {
                copySelection.clearAll();
                setSourceGroupId(
                  groups.find((group) => group.id !== activeGroupId)?.id ??
                    null,
                );
                setCopyOpen(true);
              }}
            >
              <Copy size={16} /> 从其他分组添加
            </button>
          )}
        </div>
        <Filters
          nodes={source}
          search={search}
          setSearch={setSearch}
          protocol={protocol}
          setProtocol={setProtocol}
          tag={tag}
          setTag={setTag}
          status={status}
          setStatus={setStatus}
          searchLabel="搜索全部节点"
        />
        <div className="result-count">
          {visible.length === source.length
            ? `${source.length} 个节点`
            : `${visible.length} / ${source.length} 个节点`}
        </div>
        {!visible.length ? (
          <div className="collection-empty">
            <FolderPlus size={32} />
            <h3>{source.length ? "没有匹配的节点" : "当前分组还没有节点"}</h3>
            <p>
              {source.length
                ? "调整搜索或筛选条件后重试。"
                : "使用页面顶部的添加按钮导入节点。"}
            </p>
          </div>
        ) : (
          <>
            <div className="selection-toolbar">
              <SelectionMaster
                selected={selection.selected}
                selectableIds={visibleIds}
                toggle={() => selection.toggleVisible(visibleIds)}
                label="当前节点"
              />
            </div>
            <div className="table-wrap">
              <table className="node-table">
                <thead>
                  <tr>
                    <th className="select-cell">选择</th>
                    <th>名称</th>
                    <th>服务器</th>
                    <th>协议 / 标签</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((node) => (
                    <tr
                      key={node.id}
                      className={
                        selection.isSelected(node.id)
                          ? "is-selected selectable-row"
                          : "selectable-row"
                      }
                      onMouseDown={(event) => {
                        if (
                          event.shiftKey &&
                          shouldToggleRow(event.target, true)
                        ) {
                          event.preventDefault();
                          selection.toggleOne(node.id, {
                            shiftKey: true,
                            visibleIds,
                          });
                        }
                      }}
                      onClick={(event) => {
                        if (!event.shiftKey && shouldToggleRow(event.target))
                          selection.toggleOne(node.id, {
                            visibleIds,
                          });
                      }}
                    >
                      <td className="select-cell">
                        <input
                          aria-label={`选择 ${node.name}`}
                          type="checkbox"
                          checked={selection.isSelected(node.id)}
                          onClick={(event) => {
                            event.stopPropagation();
                            selection.toggleOne(node.id, {
                              checked: event.currentTarget.checked,
                              shiftKey: event.shiftKey,
                              visibleIds,
                            });
                          }}
                          onChange={() => undefined}
                        />
                      </td>
                      <td>
                        <button
                          className="text-button node-title"
                          onClick={() => edit(node)}
                        >
                          {node.name}
                        </button>
                      </td>
                      <td className="mono">
                        {node.normalized_config.server}:
                        {node.normalized_config.port}
                      </td>
                      <td>
                        <span className={`badge ${node.protocol}`}>
                          {protocolLabel(node.protocol)}
                        </span>
                        <div>
                          {node.tags.map((item) => (
                            <span className="tag" key={item}>
                              {item}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <div className="row-actions">
                          <QueuedSwitch
                            enabled={node.enabled}
                            label={(enabled) =>
                              `${enabled ? "禁用" : "启用"}节点 ${node.name}`
                            }
                            persist={(enabled) =>
                              api(`/nodes/${node.id}/enabled`, "PATCH", {
                                enabled,
                              })
                            }
                            changed={refresh}
                            notify={notify}
                            enabledMessage="节点已启用"
                            disabledMessage="节点已禁用"
                          />
                          <button
                            className="icon-button"
                            aria-label={`编辑 ${node.name}`}
                            title="编辑节点"
                            onClick={() => edit(node)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`复制 ${node.name}`}
                            title="复制节点链接"
                            onClick={async () => {
                              const result = await api<{ uri: string }>(
                                `/nodes/${node.id}/uri`,
                              );
                              await copy(result.uri);
                            }}
                          >
                            <Copy size={15} />
                          </button>
                          <button
                            className="icon-button danger-text"
                            aria-label={`删除 ${node.name}`}
                            title="删除节点"
                            onClick={() => deleteNodes([node])}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!!selection.selectedCount && (
          <div className="bulk-bar" role="toolbar" aria-label="节点批量操作">
            <strong>已选择 {selection.selectedCount} 个节点</strong>
            <button onClick={() => setReviewOpen(true)}>
              查看已选择 {selection.selectedCount} 个
            </button>
            <button
              className="danger-text"
              onClick={() =>
                deleteNodes(
                  nodes.filter((node) => selection.selected.has(node.id)),
                )
              }
            >
              <Trash2 size={14} />
              删除已选（{selection.selectedCount}）
            </button>
            <button onClick={selection.clearAll}>清空选择</button>
          </div>
        )}
      </section>
      <LibraryModal
        open={groupEditor !== null}
        close={() => !groupBusy && setGroupEditor(null)}
        title={groupEditor === "new" ? "创建分组" : "重命名分组"}
        description="每个节点只属于一个分组；组内连接配置不可重复。"
      >
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (groupBusy || !groupName.trim()) return;
            setGroupBusy(true);
            try {
              const saved = await api<NodeGroup>(
                groupEditor === "new"
                  ? "/node-groups"
                  : `/node-groups/${groupEditor?.id}`,
                groupEditor === "new" ? "POST" : "PATCH",
                { name: groupName },
              );
              setGroupEditor(null);
              await refresh();
              setActiveGroupId(saved.id);
              resetFilters();
            } catch (error) {
              notify((error as Error).message);
            } finally {
              setGroupBusy(false);
            }
          }}
        >
          <label className="field">
            <span>分组名称</span>
            <input
              aria-label="分组名称"
              value={groupName}
              maxLength={100}
              onChange={(event) => setGroupName(event.target.value)}
            />
          </label>
          <div className="modal-actions">
            <button
              className="primary"
              type="submit"
              disabled={groupBusy || !groupName.trim()}
            >
              保存分组
            </button>
          </div>
        </form>
      </LibraryModal>
      <LibraryModal
        open={copyOpen}
        close={() => !groupBusy && setCopyOpen(false)}
        title="从其他分组添加"
        description={`创建独立节点副本到 ${activeGroup?.name || "当前分组"}；不会共享节点 ID。`}
      >
        <label className="field">
          <span>来源分组</span>
          <select
            aria-label="来源分组"
            value={sourceGroupId ?? ""}
            onChange={(event) => {
              setSourceGroupId(Number(event.target.value));
              copySelection.clearAll();
            }}
          >
            {groups
              .filter((group) => group.id !== activeGroupId)
              .map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
          </select>
        </label>
        <div className="picker-list">
          {copyCandidates.map((node) => (
            <label className="picker-node" key={node.id}>
              <input
                type="checkbox"
                aria-label={`复制 ${node.name}`}
                disabled={copyDisabled(node)}
                checked={copySelection.isSelected(node.id)}
                onChange={(event) =>
                  copySelection.toggleOne(node.id, {
                    checked: event.target.checked,
                  })
                }
              />
              <span>
                <strong>{node.name}</strong>
                <small>
                  {node.group_name} · {protocolLabel(node.protocol)}
                  {copyDisabled(node) ? " · 目标分组已存在相同配置" : ""}
                </small>
              </span>
            </label>
          ))}
        </div>
        <div className="modal-actions">
          <span>已选择 {copySelection.selectedCount} 个节点</span>
          <button
            className="primary"
            disabled={
              groupBusy || !copySelection.selectedCount || !activeGroupId
            }
            onClick={async () => {
              setGroupBusy(true);
              try {
                await api(`/node-groups/${activeGroupId}/copy`, "POST", {
                  node_ids: copySelection.selectedIds,
                });
                await refresh();
                setCopyOpen(false);
                notify("独立节点副本已创建");
              } catch (error) {
                notify((error as Error).message);
              } finally {
                setGroupBusy(false);
              }
            }}
          >
            确认复制
          </button>
        </div>
      </LibraryModal>
      <SelectedNodesDialog
        open={reviewOpen}
        close={() => setReviewOpen(false)}
        nodes={nodes}
        selected={selection.selected}
        remove={selection.removeOne}
        protocolLabel={protocolLabel}
      />
    </div>
  );
}
