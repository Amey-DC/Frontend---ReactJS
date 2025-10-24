export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string;
  status: string;
  permissions: Record<string, {
    view: boolean;
    edit: boolean;
    delete: boolean;
  }>;
}

export interface Entity {
  id: number;
  name: string;
  region: string;
  code: string;
  currency: string;
  owner: string;
  email: string;
  costCentreApplicable: "Yes" | "No";
  costCentre: string[];
  ltgaSheetCode: string;
  tbSource: string;
  Concat?: string;
  Waterfall?: string;
  [key: string]: any; // Index signature to allow dynamic access
}

export interface GroupCoAItem {
  id: number;
  groupCode: string;
  description: string;
  accountType: string;
  accountCode: string;
  spl: string;
  mpl: string;
  statement: string;
  category: string;
  groupCodeCheck: string;
  groupMappingCheck: string;
  subHeadIndex: number;
}

export interface LocalCoAItem {
  id: number;
  entityName: string;
  glCode: string;
  groupCode: string;
}

export interface CurrencyItem {
  id: number;
  monthYear: string;
  type: string;
  currency: string;
  rate: string;
}

export interface ErrorLog {
  area: string;
  entity: string;
  type: string;
  file: string;
  fieldName: string;
  glNumber: string;
}

export interface UploadedData {
  [key: string]: {
    trialBalance: boolean;
    costCentre: boolean;
  };
}

export interface ProcessingStatus {
  [key: string]: string;
}

export interface EditingItems {
  [key: string]: any;
}
