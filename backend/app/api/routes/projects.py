from fastapi import APIRouter, HTTPException
from typing import List

from app.models.schemas import SaveProjectRequest, UpdateProjectRequest
from app.services import db_service

router = APIRouter()


@router.post("/save")
async def save_project(request: SaveProjectRequest):
    try:
        project = db_service.save_project(
            user_id=request.user_id,
            project_title=request.project_title,
            analysis=request.analysis,
            bookmarked_components=request.bookmarked_components or [],
            status=request.status or "planning",
            notes=request.notes or "",
            estimated_cost=request.estimated_cost,
        )
        return {"success": True, "project": project}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{user_id}")
async def get_projects(user_id: str):
    try:
        projects = db_service.get_user_projects(user_id)
        return {"projects": projects}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/{project_id}")
async def update_project(project_id: str, request: UpdateProjectRequest):
    updates = {
        k: v
        for k, v in request.model_dump(exclude={"user_id"}).items()
        if v is not None
    }
    updated = db_service.update_project(project_id, request.user_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True, "project": updated}


@router.delete("/{project_id}")
async def delete_project(project_id: str, user_id: str):
    deleted = db_service.delete_project(project_id, user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True}


@router.patch("/{project_id}/bookmarks")
async def update_bookmarks(project_id: str, user_id: str, bookmarked: List[str]):
    updated = db_service.update_project(
        project_id, user_id, {"bookmarked_components": bookmarked}
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True, "project": updated}
