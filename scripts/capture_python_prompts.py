"""Capture the exact messages Python LOTUS sends to the LM for Phase 1 operators.

Run from the repo root (lotus-main) with the Python environment active:

    python lotus_ts_porting_pack/scripts/capture_python_prompts.py

Output is written to:

    lotus_ts_porting_pack/skeleton/packages/lotus-core/tests/fixtures/golden/
"""

import json
import sys
from pathlib import Path

import pandas as pd

import lotus
from lotus.models import LM
from lotus.types import ReasoningStrategy

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
OUTPUT_DIR = REPO_ROOT / "lotus_ts_porting_pack" / "skeleton" / "packages" / "lotus-core" / "tests" / "fixtures" / "golden"


class RecordingLM(LM):
    """LM subclass that records all messages and returns deterministic dummy answers."""

    def __init__(self, responses: list[str] | None = None, **kwargs):
        super().__init__(model="gpt-4o-mini", temperature=0.0, **kwargs)
        self.recorded: list[list[dict[str, str]]] = []
        self.responses = responses or []

    def __call__(self, messages, show_progress_bar=False, progress_bar_desc="", **kwargs):
        self.recorded.extend(messages)
        outputs = []
        for i in range(len(messages)):
            if i < len(self.responses):
                outputs.append(self.responses[i])
            else:
                outputs.append("")
        return lotus.types.LMOutput(outputs=outputs)

    def count_tokens(self, messages: list[dict[str, str]] | str) -> int:
        # Return a stable token count so cost estimation does not need real tokenizers.
        if isinstance(messages, str):
            return len(messages.split())
        return sum(len(m.get("content", "").split()) for m in messages)


def _fixture_path(name: str) -> Path:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    return OUTPUT_DIR / f"{name}.json"


def _dump(name: str, data: dict) -> None:
    path = _fixture_path(name)
    with path.open("w") as f:
        json.dump(data, f, indent=2)
    print(f"Wrote {path}")


def _messages_to_json(messages: list[list[dict[str, str]]]) -> list[list[dict[str, str]]]:
    # Deep copy to avoid any accidental mutation before serialization.
    return json.loads(json.dumps(messages))


def capture_filter_basic():
    df = pd.DataFrame({
        "title": [
            "Fix typo in README",
            "Implement distributed transaction support",
        ]
    })
    instruction = "The {title} is a small, self-contained task for a first-time contributor"
    model = RecordingLM(responses=["True", "False"])
    lotus.settings.configure(lm=model)

    result_df = df.sem_filter(instruction, default=True)
    _dump(
        "filter-basic",
        {
            "name": "filter_basic",
            "rows": df.to_dict(orient="records"),
            "langex": instruction,
            "options": {"default": True},
            "messages": _messages_to_json(model.recorded),
            "expectedRows": result_df.to_dict(orient="records"),
        },
    )


def capture_filter_with_examples():
    df = pd.DataFrame({
        "title": [
            "Add dark mode support to dashboard",
            "Support multi-region active-active replication",
        ]
    })
    instruction = "The {title} is a small, self-contained task for a first-time contributor"
    examples = pd.DataFrame({
        "title": [
            "Remove unused import in utils.py",
            "Build custom query planner to replace third-party dependency",
        ],
        "Answer": [True, False],
    })
    model = RecordingLM(responses=["True", "False"])
    lotus.settings.configure(lm=model)

    result_df = df.sem_filter(instruction, default=True, examples=examples)
    _dump(
        "filter-with-examples",
        {
            "name": "filter_with_examples",
            "rows": df.to_dict(orient="records"),
            "langex": instruction,
            "options": {"default": True},
            "examples": examples.to_dict(orient="records"),
            "messages": _messages_to_json(model.recorded),
            "expectedRows": result_df.to_dict(orient="records"),
        },
    )


def capture_filter_cot():
    df = pd.DataFrame({
        "title": [
            "Bump lodash to fix known CVE",
            "Migrate database from Postgres 13 to 16 with zero downtime",
        ]
    })
    instruction = "The {title} is a small, self-contained task for a first-time contributor"
    model = RecordingLM(
        responses=[
            "Reasoning:\nThe task is a small dependency update.\n\nAnswer: True",
            "Reasoning:\nThe task is a large infrastructure migration.\n\nAnswer: False",
        ]
    )
    lotus.settings.configure(lm=model)

    result_df = df.sem_filter(
        instruction,
        default=True,
        strategy=ReasoningStrategy.COT,
        return_explanations=True,
        return_all=True,
    )
    _dump(
        "filter-cot",
        {
            "name": "filter_cot",
            "rows": df.to_dict(orient="records"),
            "langex": instruction,
            "options": {"default": True, "strategy": "cot", "return_explanations": True, "return_all": True},
            "messages": _messages_to_json(model.recorded),
            "expectedRows": result_df.to_dict(orient="records"),
        },
    )


def capture_map_basic():
    df = pd.DataFrame({
        "document": [
            "Harry is happy and loves cats",
            "Harry is feeling nauseous",
        ]
    })
    instruction = "Label the sentiment of Harry in the {document} as positive/negative/neutral. Answer in one word."
    model = RecordingLM(responses=["Positive", "Negative"])
    lotus.settings.configure(lm=model)

    result_df = df.sem_map(instruction)
    _dump(
        "map-basic",
        {
            "name": "map_basic",
            "rows": df.to_dict(orient="records"),
            "langex": instruction,
            "messages": _messages_to_json(model.recorded),
            "expectedRows": result_df.to_dict(orient="records"),
        },
    )


def capture_map_zs_cot():
    df = pd.DataFrame({
        "document": [
            "Harry is happy and loves cats",
            "Harry is feeling nauseous",
        ]
    })
    instruction = "Label the sentiment of Harry in the {document} as positive/negative/neutral. Answer in one word."
    model = RecordingLM(
        responses=[
            "Reasoning:\nHarry is described as happy.\n\nAnswer: Positive",
            "Reasoning:\nHarry feels nauseous.\n\nAnswer: Negative",
        ]
    )
    lotus.settings.configure(lm=model)

    result_df = df.sem_map(instruction, strategy=ReasoningStrategy.ZS_COT, return_explanations=True)
    _dump(
        "map-zs-cot",
        {
            "name": "map_zs_cot",
            "rows": df.to_dict(orient="records"),
            "langex": instruction,
            "options": {"strategy": "zs_cot", "return_explanations": True},
            "messages": _messages_to_json(model.recorded),
            "expectedRows": result_df.to_dict(orient="records"),
        },
    )


def capture_extract_basic():
    df = pd.DataFrame({
        "text": ["Great product!", "Terrible service"],
        "rating": [5, 1],
    })
    output_cols = {"sentiment": "positive/negative/neutral", "emotion": "joy/anger/sadness"}
    model = RecordingLM(
        responses=[
            '{"sentiment": "positive", "emotion": "joy"}',
            '{"sentiment": "negative", "emotion": "anger"}',
        ]
    )
    lotus.settings.configure(lm=model)

    result_df = df.sem_extract(["text", "rating"], output_cols)
    _dump(
        "extract-basic",
        {
            "name": "extract_basic",
            "rows": df.to_dict(orient="records"),
            "inputColumns": ["text", "rating"],
            "outputSchema": output_cols,
            "messages": _messages_to_json(model.recorded),
            "expectedRows": result_df.to_dict(orient="records"),
        },
    )


def main():
    if not (REPO_ROOT / "lotus" / "__init__.py").exists():
        print("Error: run this script from the lotus-main repo root.", file=sys.stderr)
        sys.exit(1)

    capture_filter_basic()
    capture_filter_with_examples()
    capture_filter_cot()
    capture_map_basic()
    capture_map_zs_cot()
    capture_extract_basic()


if __name__ == "__main__":
    main()
