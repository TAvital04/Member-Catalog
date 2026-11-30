"use client";

import React from "react";
import { Student } from "@/data/students";
import { Calendar, FileText } from "lucide-react";
import Avatar from "../common/Avatar";
import { CatalogCard } from "@/components/ui";

interface StudentCardProps {
  student: Student;
  onClick: (student: Student) => void;
  adminMode?: boolean;
  canFilter?: boolean;
  isRecruiter?: boolean;
  isShortlisted?: boolean;
  onToggleShortlist?: (student: Student) => void;
  matchScore?: number;
  matchReason?: string;
}

function StudentCard({
  student,
  onClick,
  matchScore,
  matchReason,
}: StudentCardProps) {
  return (
    <CatalogCard
      avatar={
        <>
          <Avatar name={student.name} size="sm" className="sm:hidden" />
          <Avatar name={student.name} size="md" className="hidden sm:flex" />
        </>
      }
      title={student.name}
      subtitle={student.major}
      badgeRight={
        <div className="flex items-center gap-1.5">
          {matchScore !== undefined && (
            <span className="inline-flex items-center px-2 py-1 rounded-lg bg-black text-white text-[10px] font-black">
              {matchScore}%
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 bg-neutral-50 text-[10px] font-bold text-neutral-700"
            title="Click card to open Resume PDF"
          >
            <FileText size={11} />
            <span>PDF</span>
          </span>
        </div>
      }
      description={matchReason || student.bio}
      emptyDescription="No bio provided."
      footerIcon={<Calendar size={13} className="text-neutral-400" />}
      footerText={`Grad: ${student.gradDate}`}
      onClick={() => onClick(student)}
      ariaLabel={`Open ${student.name}'s Resume PDF`}
      className="data-student"
    />
  );
}

export default React.memo(StudentCard);
