export interface Patient {
  id: string;
  code: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  tier: string;
  district: string;
  lastVisit: string;
  age: string;
  dob: string;
  nid: string;
  avatar?: string;
}

export interface PrescriptionFormValues {
  od_sph: string;
  od_cyl: string;
  od_axis: string;
  od_add: string;
  os_sph: string;
  os_cyl: string;
  os_axis: string;
  os_add: string;
  pd: string;
}

export const EMPTY_RX: PrescriptionFormValues = {
  od_sph: "",
  od_cyl: "",
  od_axis: "",
  od_add: "",
  os_sph: "",
  os_cyl: "",
  os_axis: "",
  os_add: "",
  pd: "",
};

export const EMPTY_PATIENT_FORM = {
  firstName: "",
  lastName: "",
  dob: "",
  phone: "",
  email: "",
  district: "",
  nid: "",
  tier: "Silver",
};
