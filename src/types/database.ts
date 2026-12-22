export interface DatabaseOrder {
  orderId: string;
  items: DatabaseOrderItem[];
  total: number;
  timestamp: number | Date;
  table?: string;
  customerInfo: {
    uid: string;
    id?: string;
    name?: string;
    phone?: string;
  };
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface DatabaseOrderItem {
  id: string;
  type: 'mix' | 'custom' | 'drink';
  name: string;
  price: number;
  quantity: number;
  // No `image` here on purpose. Menu images are base64 data URIs of roughly
  // 900KB, so carrying one per item put order documents at 91% of Firestore's
  // 1MiB limit. Staff need the name, hookah and flavors, never a photo.
  // Identity of the combo ordered, so it can be rated from order history.
  // Optional because orders written before this shipped have none - those are
  // not rateable and the UI hides the control rather than erroring.
  comboId?: string;
  // Label the rating on this order is filed under, so it always matches the
  // favourite for the same comboId. Optional for the same reason comboId is:
  // orders written before this shipped have neither, and are not rateable.
  comboLabel?: string;
  // Drinks only: the turbolife.ro WooCommerce product id.
  productId?: number;
  mixId?: string;
  hookahId?: string;
  flavorIds?: string[];
  hookah?: string;
  tobaccoType?: 'virginia' | 'darkblend' | 'cigarleaf' | 'mix';
  tobaccoStrength?: number;
  flavors?: string[];
  flavorPercentages?: Record<string, number>;
  table?: string;
  hasLED?: boolean;
  hasColoredWater?: boolean;
  hasAlcohol?: boolean;
  hasFruits?: boolean;
}

export interface DatabaseProduct {
  id: string;
  name: string;
  price: number;
  category: string;
  description?: string;
  image: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DatabaseTable {
  id: string;
  number: string;
  isOccupied: boolean;
  currentSession?: string;
  lastUpdated: Date;
}

export interface DatabaseSession {
  id: string;
  tableId: string;
  startTime: Date;
  endTime?: Date;
  totalAmount: number;
  orders: string[];
  isActive: boolean;
}

export interface DatabaseNotification {
  id: string;
  type: 'new_order' | 'order_update' | 'system';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  orderId?: string;
}

export interface DatabaseHookah {
  id: string;
  name: string;
  price: number;
  image: string;
  isActive: boolean;
  hasLED?: boolean;
  hasColoredWater?: boolean;
  hasAlcohol?: boolean;
  hasFruits?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The admin's current promotion: a pointer to one hookah, not a flag on it.
 *
 * A boolean on each hookah could not enforce "exactly one" - setting a new one
 * would mean clearing the old one, two writes that can half-fail and leave two
 * hookahs featured, or none. With a pointer, picking a new hookah IS the unset
 * of the previous one.
 */
export interface FeaturedHookah {
  hookahId: string;
  /**
   * Optional promo line, capped at MAX_PROMO_TEXT_LENGTH. It rides inside the
   * public menu snapshot that every customer downloads on every visit, so it is
   * bounded for the same reason order items stopped carrying base64 images.
   */
  promoText?: string;
}

export interface DatabaseTobaccoType {
  id: string;
  name: string;
  description: string;
  type: 'virginia' | 'darkblend' | 'cigarleaf' | 'mix';
  image: string;
  strengthRange: {
    min: number;
    max: number;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DatabaseFlavor {
  id: string;
  name: string;
  /** English name typed in admin; wins over the draft in services/flavorNames. */
  nameEn?: string;
  image: string;
  compatibleTobaccoTypes: ('virginia' | 'darkblend' | 'cigarleaf')[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DatabaseRecommendedMix {
  id: string;
  name: string;
  price: number;
  category: string;
  mainImage: string;
  flavorImages: string[];
  bgColor: string;
  promoText?: string;
  /** "What's in it", shown instead of promoText when set. Turbo Mix leaves it empty. */
  contents?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}