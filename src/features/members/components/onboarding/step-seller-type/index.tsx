'use client';

import React, { useState, useRef } from 'react';
import { HiUser } from 'react-icons/hi';
import { HiOfficeBuilding } from 'react-icons/hi';

import Button from '@/components/controls/button';
import useOnboardingStore from '@/features/members/stores/onboarding-store';
import type { OnboardingSellerType } from '@/features/members/types/onboarding';

import StepShell from '@/features/members/components/onboarding/step-shell';
import optionCard from '@/features/members/components/option-card/option-card.module.scss';

const SELLER_TYPE_OPTIONS: {
  value: OnboardingSellerType;
  icon: React.ReactNode;
  title: string;
  description: string;
  note?: string;
}[] = [
  {
    value: 'free',
    icon: <HiUser aria-hidden="true" />,
    title: 'Sell on Your Profile',
    description: 'List gear for free on your own profile. Right for most sellers.',
  },
  {
    value: 'shop',
    icon: <HiOfficeBuilding aria-hidden="true" />,
    title: 'Create a Shop',
    description: 'A free shop page with its own name and banner, and a team of up to five.',
    note: 'Set up after onboarding from your dashboard',
  },
];

export default function StepSellerType() {
  const sellerTypeData = useOnboardingStore.use.sellerTypeData();
  const setSellerTypeData = useOnboardingStore.use.setSellerTypeData();
  const nextStep = useOnboardingStore.use.nextStep();
  const prevStep = useOnboardingStore.use.prevStep();

  const [selected, setSelected] = useState<OnboardingSellerType | null>(sellerTypeData.sellerType);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleSelect = (value: OnboardingSellerType) => {
    setSelected(value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSellerTypeData({ sellerType: selected });
    nextStep();
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    let nextIndex: number | null = null;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIndex = (index + 1) % SELLER_TYPE_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIndex = (index - 1 + SELLER_TYPE_OPTIONS.length) % SELLER_TYPE_OPTIONS.length;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(SELLER_TYPE_OPTIONS[index].value);
      return;
    }

    if (nextIndex !== null) {
      handleSelect(SELLER_TYPE_OPTIONS[nextIndex].value);
      cardRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <StepShell
      title="How do you want to sell?"
      subtitle="Pick one to start. You can open a shop any time."
      onBack={prevStep}
      onSubmit={handleSubmit}
      footer={
        <Button type="submit" fullWidth disabled={!selected}>
          Next
        </Button>
      }
    >
      <div className={optionCard.cards} role="radiogroup" aria-label="How do you want to sell?">
        {SELLER_TYPE_OPTIONS.map((option, index) => {
          const isSelected = selected === option.value;
          return (
            <div
              key={option.value}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              className={`${optionCard.card} ${isSelected ? optionCard.cardSelected : ''}`}
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected || (!selected && index === 0) ? 0 : -1}
              onClick={() => handleSelect(option.value)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              <span className={optionCard.cardIcon}>{option.icon}</span>
              <span className={optionCard.cardTitle}>{option.title}</span>
              <span className={optionCard.cardDescription}>{option.description}</span>
              {option.note && <span className={optionCard.cardNote}>{option.note}</span>}
            </div>
          );
        })}
      </div>
    </StepShell>
  );
}
