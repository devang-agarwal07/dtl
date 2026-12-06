"""Pydantic schemas that every model response must satisfy before it is used."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


class SubtopicOut(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    skill: str = Field(default="", max_length=240)
    source_passages: list[str] = Field(default_factory=list, max_length=20)
    prerequisites: list[str] = Field(default_factory=list, max_length=10)


class TopicOut(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    subtopics: list[SubtopicOut] = Field(min_length=1, max_length=20)


class TopicsOut(BaseModel):
    topics: list[TopicOut] = Field(min_length=1, max_length=30)


class QuestionOut(BaseModel):
    stem: str = Field(min_length=8, max_length=600)
    options: list[str] = Field(min_length=4, max_length=4)
    answer_index: int = Field(ge=0, le=3)
    source_passage: str = Field(min_length=1)
    explanation: str = Field(default="", max_length=600)

    @field_validator("options")
    @classmethod
    def distinct_options(cls, v: list[str]) -> list[str]:
        v = [o.strip() for o in v]
        if any(not o for o in v):
            raise ValueError("empty option")
        if len({o.lower() for o in v}) != 4:
            raise ValueError("options must be distinct")
        return v


class QuestionsOut(BaseModel):
    questions: list[QuestionOut] = Field(min_length=1, max_length=10)


class TopicQuestionOut(BaseModel):
    stem: str = Field(min_length=8, max_length=600)
    correct_answer: str = Field(min_length=1, max_length=300)
    distractors: list[str] = Field(min_length=3, max_length=3)
    explanation: str = Field(min_length=1, max_length=600)
    source_passage: str = Field(min_length=1)


class TopicQuestionsOut(BaseModel):
    questions: list[TopicQuestionOut] = Field(min_length=1, max_length=5)


class QuestionReviewOut(BaseModel):
    approved: list[int] = Field(max_length=5)


class DifficultyRating(BaseModel):
    skill_number: int = Field(ge=1, le=4)
    level: Literal["recall", "conceptual", "application", "multi_step", "unrated"]
    reason: str = Field(min_length=1, max_length=280)
    sources: list[str] = Field(max_length=3)


class DifficultyOut(BaseModel):
    ratings: list[DifficultyRating] = Field(max_length=4)


class GuideOut(BaseModel):
    explanation: str = Field(default="", max_length=3400)
    citations: list[str] = Field(default_factory=list, max_length=8)
    example: str | None = Field(default=None, max_length=1400)
    example_passage: str | None = None
    struggle: str | None = Field(default=None, max_length=600)
    insufficient: bool = False
    missing: str = Field(default="", max_length=400)
