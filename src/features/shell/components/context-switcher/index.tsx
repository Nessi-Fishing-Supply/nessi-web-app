'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { HiCheck } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import { useAuth } from '@/features/auth/context';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';
import { useShopsByMember } from '@/features/shops/hooks/use-shops';
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
import styles from './context-switcher.module.scss';

export interface ContextSwitcherProps {
  className?: string;
  onSwitched?: () => void;
}

interface SwitcherOption {
  id: string;
  kind: 'member' | 'shop';
  name: string;
  hint: string;
  avatarUrl?: string;
  colorSeed: string;
  select: () => void;
}

/**
 * APG listbox with selection NOT following focus: arrows/Home/End move focus only,
 * Enter/Space/click select (a selection triggers a context switch).
 */
export default function ContextSwitcher({ className, onSwitched }: ContextSwitcherProps) {
  const mounted = useIsMounted();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops = [] } = useShopsByMember(user?.id ?? '', !!user);
  const { activeContext, switchToShop, switchToMember } = useContextSwitch();
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  const memberName = member
    ? formatMemberName(member.first_name, member.last_name)
    : 'Your profile';
  const options: SwitcherOption[] = [
    {
      id: 'member',
      kind: 'member',
      name: memberName,
      hint: 'Personal profile',
      avatarUrl: member?.avatar_url ?? undefined,
      colorSeed: user?.id ?? 'member',
      select: () => {
        switchToMember();
        onSwitched?.();
      },
    },
    ...shops.map<SwitcherOption>((shop) => ({
      id: shop.id,
      kind: 'shop',
      name: shop.shop_name,
      hint: 'Shop',
      avatarUrl: shop.avatar_url ?? undefined,
      colorSeed: shop.id,
      select: () => {
        switchToShop(shop.id, shop.shop_name);
        onSwitched?.();
      },
    })),
  ];

  const selectedId = mounted && activeContext.type === 'shop' ? activeContext.shopId : 'member';
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.id === selectedId),
  );
  const tabbableIndex =
    focusIndex !== null && focusIndex < options.length ? focusIndex : selectedIndex;

  const moveFocus = (index: number) => {
    const next = (index + options.length) % options.length;
    setFocusIndex(next);
    itemRefs.current[next]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveFocus(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveFocus(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        moveFocus(0);
        break;
      case 'End':
        event.preventDefault();
        moveFocus(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        options[index].select();
        break;
      default:
        break;
    }
  };

  return (
    <ul
      role="listbox"
      aria-label="Act as"
      className={`${styles.list}${className ? ` ${className}` : ''}`}
    >
      {options.map((option, index) => {
        const selected = option.id === selectedId;
        return (
          <li
            key={option.id}
            role="option"
            aria-selected={selected}
            tabIndex={index === tabbableIndex ? 0 : -1}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            className={`${styles.option}${selected ? ` ${styles.selected}` : ''}`}
            onClick={option.select}
            onKeyDown={(event) => handleKeyDown(event, index)}
            onFocus={() => setFocusIndex(index)}
          >
            <Avatar
              size="sm"
              name={option.name}
              imageUrl={option.avatarUrl}
              isShop={option.kind === 'shop'}
              colorSeed={option.colorSeed}
              decorative
            />
            <span className={styles.text}>
              <span className={styles.name}>{option.name}</span>
              <span className={styles.hint}>{option.hint}</span>
            </span>
            {selected && <HiCheck className={styles.check} aria-hidden="true" />}
          </li>
        );
      })}
    </ul>
  );
}
