document.addEventListener("DOMContentLoaded", function () {
    function attachEditable(h5) {
        h5.addEventListener("click", function () {
            const sectionId = this.dataset.sectionId;
            const projectId = this.dataset.projectId;
            const text = this.innerText;

            const input = document.createElement("input");
            input.type = "text";
            input.value = text;
            input.className = "form-control form-control-sm";
            input.style.width = "auto";

            this.replaceWith(input);
            input.focus();

            const save = () => {
                const newName = input.value.trim();
                if (newName && newName !== text) {
                    fetch(`/Sections/EditSectionName`, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "RequestVerificationToken": document.querySelector('input[name="__RequestVerificationToken"]').value
                        },
                        body: JSON.stringify({
                            SectionId: sectionId,
                            ProjectId: projectId,
                            SectionName: newName
                        })
                    })
                        .then(res => res.json())
                        .then(data => {
                            if (data.success) {
                                input.replaceWith(createH5(newName, sectionId, projectId));
                            } else {
                                alert("Error updating section name");
                                input.replaceWith(createH5(text, sectionId, projectId));
                            }
                        });
                } else {
                    input.replaceWith(createH5(text, sectionId, projectId));
                }
            };

            input.addEventListener("blur", save);
            input.addEventListener("keydown", e => {
                if (e.key === "Enter") {
                    save();
                }
            });
        });
    }

    function createH5(text, sectionId, projectId) {
        const h5 = document.createElement("h5");
        h5.className = "text-info m-0 editable-section";
        h5.dataset.sectionId = sectionId;
        h5.dataset.projectId = projectId;
        h5.innerText = text;
        attachEditable(h5);
        return h5;
    }

    document.querySelectorAll(".editable-section").forEach(attachEditable);

    var dropdownElementList = [].slice.call(document.querySelectorAll('[data-bs-toggle="dropdown"]'));
    var dropdownList = dropdownElementList.map(function (dropdownToggleEl) {
        return new bootstrap.Dropdown(dropdownToggleEl);
    });

    document.querySelectorAll('.status-option').forEach(button => {
        button.addEventListener('click', function () {
            const taskId = this.dataset.taskId;
            const projectId = this.dataset.projectId;
            const newStatus = this.dataset.status;

            const taskCard = document.querySelector(`.task-card[data-task-id="${taskId}"]`);
            if (!taskCard) {
                console.warn('task-card not found for', taskId);
                return;
            }

            const checkbox = taskCard.querySelector(".form-check-input");
            const text = taskCard.querySelector(".fw-semibold");
            const dropdownBtn = document.getElementById(`selectedStatus_${taskId}`) || taskCard.querySelector("[id^='selectedStatus']");
            const spans = dropdownBtn ? dropdownBtn.querySelectorAll("span") : [];
            const dotSpan = spans[0];
            const textSpan = spans[1];

            document.querySelectorAll(`.status-option[data-task-id="${taskId}"]`).forEach(opt => opt.classList.remove('active'));
            this.classList.add('active');

            fetch('/Tasks/taskState', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'RequestVerificationToken': document.querySelector('input[name="__RequestVerificationToken"]').value
                },
                body: JSON.stringify({ taskId, projectId, status: newStatus })
            })
                .then(response => {
                    if (response.ok) {
                        if (newStatus === "Completed") {
                            text.classList.add("text-decoration-line-through");
                            text.style.color = "#979494d1";
                            dotSpan.style.backgroundColor = "#198754";
                            textSpan.textContent = "Completed";
                            checkbox.checked = true;
                        } else if (newStatus === "Pending") {
                            dotSpan.style.backgroundColor = "#ffc107";
                            textSpan.textContent = "Pending";
                            text.classList.remove("text-decoration-line-through");
                            text.classList.remove("text-secondary")
                            text.style.color = "#ffffff";
                            checkbox.checked = false;
                        } else {
                            textSpan.textContent = "In Progress";
                            dotSpan.style.backgroundColor = "#0d6efd";
                            text.classList.remove("text-decoration-line-through");
                            text.classList.remove("text-secondary")
                            text.style.color = "#ffffff";
                            checkbox.checked = false;
                        }
                    } else {
                        alert("Failed to update task status.");
                    }
                });
        });
    });

    document.body.addEventListener("change", function (e) {
        if (e.target.classList.contains("form-check-input")) {
            const taskId = e.target.dataset.taskId;
            const projectId = e.target.dataset.projectId;
            const status = e.target.dataset.status == "Completed" ? "Pending" : "Completed";
            const taskCard = document.querySelector(`.task-card[data-task-id="${taskId}"]`);
            const checkbox = taskCard.querySelector(".form-check-input");
            const text = taskCard.querySelector(".fw-semibold");
            const dropdownBtn = document.getElementById(`selectedStatus_${taskId}`) || taskCard.querySelector("[id^='selectedStatus']");
            const spans = dropdownBtn ? dropdownBtn.querySelectorAll("span") : [];
            const dotSpan = spans[0];
            const textSpan = spans[1];
            fetch("/Tasks/TaskState", {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'RequestVerificationToken': document.querySelector('input[name="__RequestVerificationToken"]').value
                },
                body: JSON.stringify({
                    taskId,
                    projectId,
                    status
                })
            })
                .then(response => {
                    if (response.ok) {
                        if (status === "Completed") {
                            text.classList.add("text-decoration-line-through");
                            text.style.color = "#979494d1";
                            dotSpan.style.backgroundColor = "#198754";
                            textSpan.textContent = "Completed";
                            checkbox.checked = true;
                        }
                        else {
                            dotSpan.style.backgroundColor = "#ffc107";
                            textSpan.textContent = "Pending";
                            text.classList.remove("text-decoration-line-through");
                            text.classList.remove("text-secondary")
                            text.style.color = "#ffffff";
                            checkbox.checked = false;
                        }
                        e.target.dataset.status = status;
                    }
                })
        }
    })
    document.body.addEventListener('click', function (e) {
        if (e.target.classList.contains('assignee-option')) {
            const taskId = e.target.dataset.taskId;
            const projectId = e.target.dataset.projectId;
            const assigneeId = e.target.dataset.assigneeId;
            const assigneeSpan = document.querySelector(`#Assignee-span-${taskId}`);

            e.target.closest('ul').querySelectorAll('.assignee-option').forEach(opt => opt.classList.remove('active'));
            e.target.classList.add('active');

            fetch('/Tasks/Assign', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'RequestVerificationToken': document.querySelector('input[name="__RequestVerificationToken"]').value
                },
                body: JSON.stringify({
                    taskId,
                    projectId,
                    memberId: assigneeId
                })
            })
                .then(response => {
                    if (response.ok) {
                        assigneeSpan.textContent = e.target.textContent.trim();
                    } else {
                        alert("Failed to assign task.");
                    }
                });
        }
    });


    document.querySelectorAll(".task-list").forEach(list => {
        new Sortable(list, {
            group: "tasks",
            animation: 100,
            delay: 0,
            delayOnTouchStart: false,
            forceFallback: true,
            fallbackTolerance: 0,
            dragoverBubble: false,
            removeCloneOnHide: true,
            preventOnFilter: false,

            onStart: function (evt) {
                evt.item.style.opacity = "0.6";
                evt.item.style.transform = "rotate(5deg)";
            },

            onEnd: async function (evt) {
                evt.item.style.opacity = "1";
                evt.item.style.transform = "none";

                const taskId = evt.item.dataset.taskId;
                const oldSectionId = evt.from.dataset.sectionId;
                const newSectionId = evt.to.dataset.sectionId;
                const projectId = evt.to.dataset.projectId;

                const prevTask = evt.item.previousElementSibling;
                const nextTask = evt.item.nextElementSibling;

                const prevTaskId = prevTask ? prevTask.dataset.taskId : null;
                const nextTaskId = nextTask ? nextTask.dataset.taskId : null;

                try {
                    const response = await fetch("/Tasks/ReorderTasks", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "RequestVerificationToken": document.querySelector('input[name="__RequestVerificationToken"]').value
                        },
                        body: JSON.stringify({
                            SectionId: newSectionId,
                            ProjectId: projectId,
                            TaskId: taskId,
                            PrevTaskId: prevTaskId,
                            NextTaskId: nextTaskId
                        })
                    });

                    if (!response.ok) throw new Error("Failed to reorder tasks.");
                    console.log(`✅ Reorder saved: Task ${taskId}, prev=${prevTaskId}, next=${nextTaskId}`);
                } catch (err) {
                    alert(err.message);
                }
            }
        });
    });
    document.querySelectorAll('.task-card .dropdown').forEach(dropdown => {
        const toggle = dropdown.querySelector('[data-bs-toggle="dropdown"]');
        const menu = dropdown.querySelector('.dropdown-menu');
        if (!toggle || !menu) return;

        let placeholder = null;

        dropdown.addEventListener('show.bs.dropdown', () => {
            placeholder = document.createComment('dropdown-placeholder');
            menu.parentNode.insertBefore(placeholder, menu);

            document.body.appendChild(menu);
            menu.style.position = 'absolute';
            menu.style.zIndex = '99999';
            menu.style.minWidth = Math.max(toggle.offsetWidth, menu.offsetWidth) + 'px';
        });

        dropdown.addEventListener('shown.bs.dropdown', () => {
            const r = toggle.getBoundingClientRect();
            const menuRect = menu.getBoundingClientRect();

            let left = r.left + window.scrollX;
            let top = r.bottom + window.scrollY;

            if (left + menuRect.width > window.innerWidth) {
                left = Math.max(window.innerWidth - menuRect.width - 8, 8);
            }
            if (top + menuRect.height > window.scrollY + window.innerHeight) {
                top = r.top + window.scrollY - menuRect.height;
            }

            menu.style.left = left + 'px';
            menu.style.top = top + 'px';
        });

        dropdown.addEventListener('hide.bs.dropdown', () => {
            if (placeholder) {
                placeholder.parentNode.insertBefore(menu, placeholder);
                placeholder.remove();
                placeholder = null;
                menu.style.position = '';
                menu.style.left = '';
                menu.style.top = '';
                menu.style.zIndex = '';
                menu.style.minWidth = '';
            }
        });
    });
});

document.body.addEventListener('click', function (e) {
    if (e.target.classList.contains('load-more-btn') || e.target.closest('.load-more-btn')) {
        const btn = e.target.classList.contains('load-more-btn') ? e.target : e.target.closest('.load-more-btn');
        const sectionId = btn.dataset.sectionId;
        const projectId = btn.dataset.projectId;
        const page = parseInt(btn.dataset.page);

        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Loading...';

        fetch(`/Tasks/GetTasksForSection?projectId=${projectId}&sectionId=${sectionId}&page=${page}`)
            .then(response => response.json())
            .then(tasks => {
                if (tasks.length > 0) {
                    const taskList = document.getElementById(`section-${sectionId}`);
                    tasks.forEach(task => {
                        const taskCard = createTaskCard(task);
                        taskList.insertAdjacentHTML('beforeend', taskCard);
                    });

                    btn.dataset.page = page + 1;
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fas fa-chevron-down me-1"></i> Load More';

                    if (tasks.length < 10) {
                        btn.remove();
                    }
                } else {
                    btn.remove();
                }
            })
            .catch(err => {
                console.error(err);
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-chevron-down me-1"></i> Load More';
                alert("Failed to load more tasks.");
            });
    }
});

function createTaskCard(task) {
    const statusColors = {
        "Pending": "#ffc107",
        "In_Progress": "#0d6efd",
        "Completed": "#198754",
        "Default": "#6c757d"
    };
    const statusColor = statusColors[task.status] || statusColors["Default"];
    const isCompleted = task.status === "Completed";
    const textDecoration = isCompleted ? "text-decoration-line-through text-secondary" : "";
    const checked = isCompleted ? "checked" : "";

    return `
            <div class="task-card mb-3 p-3 text-light position-relative fade-in" data-task-id="${task.taskId}">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="form-check mt-1">
                        <input class="form-check-input" type="checkbox"
                               id="taskCheck_${task.taskId}"
                               data-status="${task.status}"
                               data-project-id="${task.projectId}"
                               data-task-id="${task.taskId}"
                               ${checked} />
                    </div>

                    <div class="ms-2 flex-grow-1">
                        <div class="fw-semibold ${textDecoration}">
                            ${task.title}
                        </div>

                        ${task.description ? `<div class="small text-secondary">${task.description}</div>` : ''}

                        ${task.scheduleDateTime ? `
                            <div class="small text-warning mt-1">
                                <i class="fas fa-clock me-1"></i>${new Date(task.scheduleDateTime).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                            </div>` : ''}
                    </div>

                    <div class="dropdown ms-2" data-bs-display="static">
                        <button class="btn btn-sm text-secondary" type="button" id="taskMenuButton-${task.taskId}"
                                data-bs-toggle="dropdown" aria-expanded="false">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>

                        <ul class="dropdown-menu dropdown-menu-dark glass border-0 shadow" aria-labelledby="taskMenuButton-${task.taskId}">
                            <li>
                                <a class="dropdown-item" href="/Tasks/EditTask?projectId=${task.projectId}&taskId=${task.taskId}">
                                    <i class="fas fa-pen me-2"></i> Edit Task
                                </a>
                            </li>
                            <li>
                                <form action="/Tasks/delete" method="post" class="m-0">
                                    <input type="hidden" name="__RequestVerificationToken" value="${document.querySelector('#antiforgeryForm input[name="__RequestVerificationToken"]')?.value || ''}" />
                                    <input type="hidden" name="projectId" value="${task.projectId}" />
                                    <input type="hidden" name="taskId" value="${task.taskId}" />
                                    <button type="submit" class="dropdown-item text-danger">
                                        <i class="fas fa-trash-alt me-2"></i> Delete Task
                                    </button>
                                </form>
                            </li>
                        </ul>
                    </div>
                </div>

                <div class="d-flex gap-2 mt-3">
                    <div class="dropdown" data-bs-display="static">
                        <button id="selectedStatus_${task.taskId}" class="btn btn-sm d-flex align-items-center gap-2 px-2 py-1 rounded-2 glass text-light border-0"
                                type="button" data-bs-display="static" data-bs-toggle="dropdown" aria-expanded="false"
                                data-status="${task.status}" style="font-size: 0.8rem;">
                            <span class="status-dot" style="width: 10px; height: 10px; border-radius: 50%; display: inline-block; background-color:${statusColor};"></span>
                            <span class="fw-semibold">${task.status.replace("_", " ")}</span>
                            <i class="fas fa-chevron-down ms-1 small"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-dark glass border-0 shadow-sm">
                            ${['Pending', 'In_Progress', 'Completed'].map(status => `
                                <li>
                                    <button type="button" class="dropdown-item d-flex align-items-center gap-2 status-option ${status === task.status ? "active" : ""}"
                                            data-task-id="${task.taskId}" data-project-id="${task.projectId}" data-status="${status}">
                                        <span class="status-dot" style="background-color:${statusColors[status]};"></span>
                                        ${status.replace("_", " ")}
                                    </button>
                                </li>
                            `).join('')}
                        </ul>
                    </div>

                    <div class="dropdown">
                        <button id="Assignee_${task.taskId}" class="btn btn-sm d-flex align-items-center gap-2 px-2 py-1 rounded-2 glass text-light border-0"
                                type="button" data-bs-toggle="dropdown" aria-expanded="false" style="font-size: 0.8rem;">
                            <span id="Assignee-span-${task.taskId}">${task.assignee ? task.assignee.personName : "Unassigned"}</span>
                            <i class="fas fa-user ms-1 small" aria-hidden="true"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-dark glass border-0 shadow-sm">
                             ${task.project.projectMembers.map(person => `
                                <li>
                                    <button type="button" class="dropdown-item d-flex align-items-center gap-2 assignee-option ${task.assignee?.id === person.memberId ? "active" : ""}"
                                            data-task-id="${task.taskId}" data-project-id="${task.projectId}" data-assignee-id="${person.memberId}"
                                            id="assignee-name-${person.memberId}">
                                        ${person.member.personName}
                                    </button>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                </div>
            </div>
        `;
}