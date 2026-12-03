'use client';

import React, { useState, useRef } from 'react';
import { HiUser, HiOfficeBuilding } from 'react-icons/hi';

import Link from 'next/link';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import Checkbox from '@/components/controls/checkbox';
import { useToast } from '@/components/indicators/toast/context';
import { useUpdateMember } from '@/features/members/hooks/use-member';

import optionCard from '@/features/members/components/option-card/option-card.module.scss';
import styles from './seller-onboarding-modal.module.scss';

interface SellerOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  onComplete: (path: 'free' | 'shop') => void;
}

type SellerPath = 'free' | 'shop';

const SELLER_OPTIONS: {
  value: SellerPath;
  icon: React.ReactNode;
  title: string;
  description: string;
}[] = [
  {
    value: 'free',
    icon: <HiUser aria-hidden="true" />,
    title: 'Sell on your profile',
    description: 'List under your own name. Nothing to set up.',
  },
  {
    value: 'shop',
    icon: <HiOfficeBuilding aria-hidden="true" />,
    title: 'Create a shop',
    description: 'A free shop page with its own name and banner, and a team of up to five.',
  },
];

export default function SellerOnboardingModal({
  isOpen,
  onClose,
  userId,
  onComplete,
}: SellerOnboardingModalProps) {
  const [step, setStep] = useState(1);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [selected, setSelected] = useState<SellerPath | null>(null);

  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const { showToast } = useToast();
  const updateMember = useUpdateMember();

  const handleClose = () => {
    onClose();
    setStep(1);
    setTermsAccepted(false);
    setSelected(null);
  };

  const handleNext = () => {
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
  };

  const handleSelect = (value: SellerPath) => {
    setSelected(value);
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    let nextIndex: number | null = null;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIndex = (index + 1) % SELLER_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIndex = (index - 1 + SELLER_OPTIONS.length) % SELLER_OPTIONS.length;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(SELLER_OPTIONS[index].value);
      return;
    }

    if (nextIndex !== null) {
      handleSelect(SELLER_OPTIONS[nextIndex].value);
      cardRefs.current[nextIndex]?.focus();
    }
  };

  const handleGetStarted = () => {
    if (!selected) return;

    if (selected === 'shop') {
      onComplete('shop');
      return;
    }

    updateMember.mutate(
      { userId, data: { is_seller: true } },
      {
        onSuccess: () => {
          showToast({
            message: 'Selling is on',
            description: 'List your first piece of gear whenever you’re ready.',
            type: 'success',
          });
          onComplete('free');
        },
        onError: () => {
          showToast({
            message: 'Couldn’t turn on selling',
            description: 'Check your connection and try again.',
            type: 'error',
          });
        },
      },
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} ariaLabelledBy="seller-onboarding-heading">
      {step === 1 && (
        <div className={styles.container}>
          <h2 id="seller-onboarding-heading" className={styles.heading}>
            Start selling on Nessi
          </h2>

          {/* Three lines in the /sell voice: what it costs, where the money is, what you owe the
              buyer. The second is the one nothing else said: payouts are not open yet. */}
          <ul className={styles.points}>
            <li className={styles.bodyText}>
              <strong>Six percent when it sells</strong> (99&cent; under $15). Nothing to list,
              nothing monthly.
            </li>
            <li className={styles.bodyText}>
              <strong>Nessi holds the buyer’s payment</strong> until the gear arrives as described.
              Payouts to your bank are coming soon; until then, your completed sales wait for you
              here.
            </li>
            <li className={styles.bodyText}>
              <strong>You describe it honestly</strong> and ship it promptly, or arrange the pickup.
            </li>
          </ul>

          <Checkbox
            name="seller-terms"
            id="seller-terms-checkbox"
            isRequired
            checked={termsAccepted}
            onChange={setTermsAccepted}
            label={
              <>
                I agree to the{' '}
                <Link href="/terms#selling" target="_blank" className={styles.termsLink}>
                  seller terms
                  <span className="sr-only"> (opens in a new tab)</span>
                </Link>
              </>
            }
          />

          <div className={styles.footer}>
            <Button fullWidth disabled={!termsAccepted} onClick={handleNext}>
              Next
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className={styles.container}>
          <div className={styles.backRow}>
            <button type="button" className={optionCard.back} onClick={handleBack}>
              Back
            </button>
          </div>

          <h2 id="seller-onboarding-heading" className={styles.heading}>
            How do you want to sell?
          </h2>

          <div className={optionCard.cards} role="radiogroup" aria-label="How do you want to sell?">
            {SELLER_OPTIONS.map((option, index) => {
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
                </div>
              );
            })}
          </div>

          <div className={styles.footer}>
            <Button
              fullWidth
              disabled={!selected}
              loading={updateMember.isPending}
              onClick={handleGetStarted}
            >
              Get started
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
