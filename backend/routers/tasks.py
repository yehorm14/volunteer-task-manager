from fastapi import APIRouter, Query, status
from sqlalchemy import func

from .. import schemas, models
from ..deps import DB, CurrentUser, WritableUser, get_owned_task
from ..task_status import TASK_STATUSES, TaskStatus

DEFAULT_TASK_LIMIT = 100
MAX_TASK_LIMIT = 500

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.post("", response_model=schemas.Task, status_code=status.HTTP_201_CREATED)
def create_task(task_in: schemas.TaskCreate, current_user: WritableUser, db: DB):
    new_task = models.Task(**task_in.model_dump(), owner_id=current_user.id)
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task


@router.get("", response_model=list[schemas.Task])
def read_tasks(
    current_user: CurrentUser,
    db: DB,
    limit: int = Query(DEFAULT_TASK_LIMIT, ge=1, le=MAX_TASK_LIMIT),
    offset: int = Query(0, ge=0),
    status: TaskStatus | None = None,
):
    tasks = db.query(models.Task).filter(models.Task.owner_id == current_user.id)
    if status is not None:
        tasks = tasks.filter(models.Task.status == status)
    return tasks.order_by(models.Task.id).offset(offset).limit(limit).all()


@router.get("/totals", response_model=schemas.TaskTotals)
def read_task_totals(current_user: CurrentUser, db: DB):
    counts = (
        db.query(models.Task.status, func.count(models.Task.id))
        .filter(models.Task.owner_id == current_user.id)
        .group_by(models.Task.status)
        .all()
    )
    by_status = dict.fromkeys(TASK_STATUSES, 0)
    by_status.update(counts)
    return schemas.TaskTotals(total=sum(by_status.values()), by_status=by_status)


@router.get("/{task_id}", response_model=schemas.Task)
def read_task(task_id: int, current_user: CurrentUser, db: DB):
    return get_owned_task(db, task_id, current_user)


@router.patch("/{task_id}", response_model=schemas.Task)
def update_task(task_id: int, task_in: schemas.TaskUpdate, current_user: WritableUser, db: DB):
    task = get_owned_task(db, task_id, current_user)
    for key, value in task_in.model_dump(exclude_unset=True).items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, current_user: WritableUser, db: DB):
    task = get_owned_task(db, task_id, current_user)
    db.delete(task)
    db.commit()
    return None
