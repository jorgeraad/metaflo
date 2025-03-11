"use client";

import React from "react";
import { logout } from "../actions";

interface LogoutButtonProps {
  className?: string;
  variant?: "primary" | "secondary" | "outline";
  size?: "sm" | "md" | "lg";
  label?: string;
}

/**
 * Logout button component.
 * Uses the server action to log the user out.
 */
export default function LogoutButton({
  className = "",
  variant = "secondary",
  size = "md",
  label = "Sign out"
}: LogoutButtonProps) {
  // Determine button styling based on variant and size
  const baseStyle = "flex items-center justify-center rounded-md font-medium transition-colors";
  
  const variantStyles = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200",
    outline: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
  };
  
  const sizeStyles = {
    sm: "text-sm px-3 py-1.5",
    md: "text-base px-4 py-2",
    lg: "text-lg px-5 py-2.5"
  };
  
  const buttonClass = `${baseStyle} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`;

  return (
    <form action={logout}>
      <button className={buttonClass} type="submit">
        {label}
      </button>
    </form>
  );
} 