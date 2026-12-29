import {
  type Member,
  memberApi,
  readMembers,
  roleLabels,
  statusLabels,
} from '@entities/member';
import { MemberDialog } from '@features/member-edit';
import { Button } from '@frontend-kit/ui';
import { isApiMode, useReadOnly } from '@shared/api/admin';
import { useCollection } from '@shared/lib/useCollection';
import { DataList } from '@shared/ui/data-list';
import { RecordLoader } from '@shared/ui/record-loader';
import { UserPlus } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
const filters = [
  {
    key: 'status',
    label: '상태',
    options: options(statusLabels),
    getValue: (member: Member) => member.status,
  },
  {
    key: 'role',
    label: '역할',
    options: options(roleLabels),
    getValue: (member: Member) => member.role,
  },
];

const statusColors = {
  active: 'text-accent',
  pending: 'text-muted',
  suspended: 'text-danger',
};

/** 목록 조건을 그대로 두고 URL에서 선택한 회원을 편집한다. */
export function MembersView() {
  const {
    items: members,
    refreshKey,
    update,
  } = useCollection(readMembers, memberApi.subscribe);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const readOnly = useReadOnly();
  const requested = params.get('member');
  const selected = readOnly && requested === 'new' ? null : requested;
  const previous = useRef<string | null>(null);
  const savedId = useRef<string | null>(null);
  const registerButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (previous.current !== null && selected === null) {
      const opener =
        document.getElementById(`member-${previous.current}`) ??
        registerButton.current ??
        document.querySelector('h1');
      opener?.focus({ preventScroll: true });
    }
    previous.current = selected;
  }, [selected]);

  const open = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('member', id);
    setParams(next, { state: { fromMembers: true }, preventScrollReset: true });
  };
  const close = () => {
    if (location.state?.fromMembers) {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('member');
    setParams(next, { replace: true, preventScrollReset: true });
  };

  return (
    <>
      <DataList
        title="회원 관리"
        noun="회원"
        items={members}
        loadPage={isApiMode() ? memberApi.list : undefined}
        refreshKey={refreshKey}
        onRowsReady={() => {
          if (!savedId.current) return;
          const id = savedId.current;
          savedId.current = null;
          if (
            document.activeElement?.matches('body, main, h1') ||
            document.activeElement === registerButton.current
          ) {
            document.getElementById('member-' + id)?.focus();
          }
        }}
        action={
          !readOnly && (
            <Button
              ref={registerButton}
              onClick={() => open('new')}
              className="inline-flex items-center justify-center gap-2"
            >
              <UserPlus size={18} aria-hidden="true" />
              회원 등록
            </Button>
          )
        }
        searchPlaceholder="이름 또는 이메일 검색"
        searchText={member => `${member.name} ${member.email}`}
        filters={filters}
        columns={[
          {
            key: 'name',
            label: '회원',
            sortValue: member => member.name,
            render: member => (
              <button
                type="button"
                id={`member-${member.id}`}
                aria-haspopup="dialog"
                onClick={() => open(member.id)}
                className="group flex min-h-11 max-w-full items-center gap-3 rounded text-left"
              >
                <span
                  aria-hidden="true"
                  className="hidden size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent sm:grid"
                >
                  {Array.from(member.name.trim())[0]}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink underline-offset-4 group-hover:text-accent group-hover:underline">
                    {member.name}
                  </span>
                  <span className="block text-xs leading-5 break-all text-muted sm:text-sm">
                    {member.email}
                  </span>
                  <span className="block text-xs text-muted md:hidden">
                    {roleLabels[member.role]}
                  </span>
                </span>
              </button>
            ),
          },
          {
            key: 'role',
            label: '역할',
            sortValue: member => roleLabels[member.role],
            hideOnMobile: true,
            render: member => roleLabels[member.role],
          },
          {
            key: 'status',
            label: '상태',
            sortValue: member => statusLabels[member.status],
            render: member => (
              <span
                className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${statusColors[member.status]}`}
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-current"
                />
                {statusLabels[member.status]}
              </span>
            ),
          },
          {
            key: 'joinedAt',
            label: '가입일',
            hideOnMobile: true,
            align: 'right',
            sortValue: member => member.joinedAt,
            render: member => (
              <time
                dateTime={member.joinedAt}
                className="text-muted tabular-nums whitespace-nowrap"
              >
                {member.joinedAt}
              </time>
            ),
          },
        ]}
      />
      <RecordLoader
        id={selected === 'new' ? null : selected}
        local={members.find(member => member.id === selected)}
        load={memberApi.read}
        onClose={close}
      >
        {member => (
          <MemberDialog
            key={selected}
            open={selected !== null}
            creating={selected === 'new'}
            member={member}
            onSaved={(id, next) => {
              previous.current = id;
              if (!next) savedId.current = id;
              update(next);
            }}
            onClose={close}
          />
        )}
      </RecordLoader>
    </>
  );
}
