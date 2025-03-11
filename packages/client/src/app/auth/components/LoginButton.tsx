"use client";

import React from "react";
import { loginWithGoogle } from "../actions";

interface LoginButtonProps {
  className?: string;
  variant?: "primary" | "secondary" | "outline";
  size?: "sm" | "md" | "lg";
  label?: string;
}

/**
 * Login button component.
 * Uses the server action to initiate the OAuth flow.
 */
export default function LoginButton({
  className = "",
  variant = "primary",
  size = "md",
  label = "Sign in"
}: LoginButtonProps) {
  // Determine button styling based on variant and size
  const baseStyle = "flex items-center justify-center rounded-md font-medium transition-all";
  
  const variantStyles = {
    primary: "bg-blue-600 text-white hover:bg-blue-700 shadow-sm",
    secondary: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    outline: "border border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
  };
  
  const sizeStyles = {
    sm: "text-xs px-3 py-1",
    md: "text-xs px-4 py-1.5",
    lg: "text-sm px-5 py-2"
  };
  
  const buttonClass = `${baseStyle} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`;

  return (
    <form action={loginWithGoogle} className="w-full">
      <button className={buttonClass} type="submit">
        <span>{label}</span>
      </button>
    </form>
  );
} 