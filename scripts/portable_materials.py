"""Remove local authoring paths from reader copies after source/ZIP verification."""
import io
import json
from pathlib import Path
import zipfile

ARCHIVES = ("materials/career-evolution.zip", "materials/agent-architecture-system.zip")


def portable_metadata(name, data):
    """Retain source file names and report references without workstation paths."""
    if name.endswith("source-visual-manifest.json"):
        source = json.loads(data)["source"]["path"]
        return data.replace(source.encode(), Path(source).name.encode())
    if name.endswith("/cycle.json") and b"/learner-materials/evidence/" in data:
        for path in json.loads(data)["reports"].values():
            data = data.replace(path.encode(), path.split("/learner-materials/")[-1].encode())
    return data


def reader_copy(name, raw):
    if name in ARCHIVES:
        out = io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(raw)) as source, zipfile.ZipFile(out, "w") as target:
            for entry in source.infolist():
                target.writestr(entry, portable_metadata(entry.filename, source.read(entry)))
        return out.getvalue()
    return portable_metadata(name, raw)


def prepare_pages():
    site = Path("dist-github-pages")
    for name in ARCHIVES:
        archive = site / name
        directory = archive.with_suffix("")
        archive.write_bytes(reader_copy(name, archive.read_bytes()))
        with zipfile.ZipFile(archive) as bundle:
            for member in bundle.namelist():
                if not member.endswith(("source-visual-manifest.json", "/cycle.json")):
                    continue
                path = directory / member.removeprefix(directory.name + "/")
                relative = path.relative_to(site).as_posix()
                content = reader_copy(relative, path.read_bytes())
                if content != bundle.read(member) or b"/Users/" in content or b"/Volumes/" in content:
                    raise ValueError(f"Invalid reader metadata in {relative}")
                if content != path.read_bytes():
                    path.write_bytes(content)


if __name__ == "__main__":
    prepare_pages()
