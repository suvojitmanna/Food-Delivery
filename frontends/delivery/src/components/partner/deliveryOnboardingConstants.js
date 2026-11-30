import {
  FiUser,
  FiTruck,
  FiShield,
  FiFileText,
} from "react-icons/fi";
import { FaMotorcycle } from "react-icons/fa6";
import {
  MdOutlineElectricMoped,
  MdOutlinePedalBike,
  MdOutlineTwoWheeler,
} from "react-icons/md";

export const DELIVERY_STEPS = [
  {
    step: 1,
    title: "Personal & Zone",
    subtitle: "Identity, GPS pin & contact",
    icon: FiUser,
  },
  {
    step: 2,
    title: "Vehicle & Shifts",
    subtitle: "Vehicle, DL, work shift & kit",
    icon: FiTruck,
  },
  {
    step: 3,
    title: "KYC & Bank Payout",
    subtitle: "Aadhaar, PAN, RC & bank UPI",
    icon: FiShield,
  },
  {
    step: 4,
    title: "Partner Contract",
    subtitle: "Terms review & submission",
    icon: FiFileText,
  },
];

export const VEHICLE_TYPES = [
  {
    id: "motorcycle",
    label: "Motorcycle / Bike",
    description: "Best for long-distance & high-volume city runs",
    requiresPlateAndDl: true,
    icon: FaMotorcycle,
  },
  {
    id: "scooter",
    label: "Scooter / Activa",
    description: "Easy urban traffic agility & floorboard bag space",
    requiresPlateAndDl: true,
    icon: MdOutlineTwoWheeler,
  },
  {
    id: "ev",
    label: "Electric Two-Wheeler",
    description: "Zero fuel cost • eco-friendly city fleet",
    requiresPlateAndDl: true,
    icon: MdOutlineElectricMoped,
  },
  {
    id: "bicycle",
    label: "Bicycle / E-Cycle",
    description: "Short-radius hyperlocal deliveries • no DL or RC needed",
    requiresPlateAndDl: false,
    icon: MdOutlinePedalBike,
  },
];

export const WORK_TYPES = [
  {
    id: "full_time",
    label: "Full-Time Partner",
    subtitle: "8–10 hrs/day • Priority surge & weekly bonuses",
  },
  {
    id: "part_time",
    label: "Part-Time Partner",
    subtitle: "4–5 hrs/day • Ideal for students & side income",
  },
  {
    id: "weekend",
    label: "Weekend / Peak Gig",
    subtitle: "Fri–Sun & dinner rush • High per-order incentives",
  },
];

export const SHIFT_PREFERENCES = [
  { id: "morning", label: "Morning (6 AM – 12 PM)" },
  { id: "afternoon", label: "Afternoon (12 PM – 5 PM)" },
  { id: "evening", label: "Evening (5 PM – 11 PM)" },
  { id: "late_night", label: "Late Night (11 PM – 3 AM)" },
  { id: "flexible", label: "Flexible / All Shifts" },
];

export const LANGUAGES_LIST = [
  "English",
  "Hindi",
  "Bengali",
  "Marathi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Gujarati",
  "Punjabi",
  "Malayalam",
];

export const TSHIRT_SIZES = ["S", "M", "L", "XL", "XXL"];

export const EMERGENCY_RELATIONS = [
  "Father",
  "Mother",
  "Spouse",
  "Brother",
  "Sister",
  "Friend",
  "Relative",
];

export const GENDERS = [
  { id: "Male", label: "Male" },
  { id: "Female", label: "Female" },
  { id: "Other", label: "Other" },
];

export const isValidPhone = (v) =>
  /^\d{10}$/.test(String(v || "").replace(/\D/g, ""));

export const isValidAadhaar = (v) =>
  /^\d{12}$/.test(String(v || "").replace(/\s/g, ""));

export const isValidPan = (v) =>
  /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(String(v || "").trim().toUpperCase());

export const isValidIfsc = (v) =>
  /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(v || "").trim().toUpperCase());

export const isValidPincode = (v) =>
  /^\d{6}$/.test(String(v || "").trim());

export const isAdultDob = (dobStr) => {
  if (!dobStr) return false;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 18;
};
