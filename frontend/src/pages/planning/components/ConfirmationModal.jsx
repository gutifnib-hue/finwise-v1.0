import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingDown,
  Calendar,
  Wallet,
  Zap,
  X,
  Plus,
  ChevronDown,
  ChevronUp,
  Edit,
  Trash2,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  PiggyBank,
  TrendingUp,
  Save,
  ChevronRight,
  Clock
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  Legend
} from "recharts";
import { useAuth } from "../../../contexts/AuthContext";
import usePermission from "../../../hooks/usePermission";
import toast from "react-hot-toast";
import ConfirmationModal from "../../components/ConfirmationModal";