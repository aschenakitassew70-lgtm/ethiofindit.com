export type FeatureCategory =
  | 'shopping'
  | 'ai'
  | 'business'
  | 'jobs'
  | 'wholesale'
  | 'learn'
  | 'news'
  | 'account';

export interface FeatureIconItem {
  id: string;
  labelEn: string;
  labelAm: string;
  category: FeatureCategory;
  categoryLabelEn: string;
  categoryLabelAm: string;
  descriptionEn: string;
  descriptionAm: string;
  defaultVisible: boolean;
  isNew?: boolean;
}

export interface InterfacePreferences {
  hiddenIconIds: string[];
  mode: 'expanded' | 'compact';
  customizedAt?: string | null;
}
