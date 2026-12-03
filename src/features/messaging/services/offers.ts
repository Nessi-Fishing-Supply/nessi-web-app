import { get, post } from '@/libs/fetch';
import type {
  Offer,
  OfferWithDetails,
  CreateOfferParams,
  CounterOfferParams,
} from '@/features/messaging/types/offer';

export const createOffer = async (params: CreateOfferParams): Promise<Offer> =>
  post<Offer>('/api/offers', params);

/** Every offer in a conversation, oldest first — each offer bubble's status comes from here. */
export const getThreadOffers = async (threadId: string): Promise<Offer[]> =>
  get<Offer[]>(`/api/offers?threadId=${encodeURIComponent(threadId)}`);

/** The member's offers still in play (pending or accepted, in date), either side. */
export const getMyLiveOffers = async (): Promise<Offer[]> => get<Offer[]>('/api/offers?scope=live');

export const getOffer = async (offerId: string): Promise<OfferWithDetails> =>
  get<OfferWithDetails>(`/api/offers/${offerId}`);

export const acceptOffer = async (offerId: string): Promise<Offer> =>
  post<Offer>(`/api/offers/${offerId}/accept`);

export const declineOffer = async (offerId: string): Promise<Offer> =>
  post<Offer>(`/api/offers/${offerId}/decline`);

export const counterOffer = async (offerId: string, params: CounterOfferParams): Promise<Offer> =>
  post<Offer>(`/api/offers/${offerId}/counter`, params);
