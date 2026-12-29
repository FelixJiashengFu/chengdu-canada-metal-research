package com.cdlishengmetal.app.ui

import android.text.format.Formatter
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.cdlishengmetal.app.AppModel
import com.cdlishengmetal.app.R
import com.cdlishengmetal.app.data.Advice
import com.cdlishengmetal.app.data.Files
import com.cdlishengmetal.app.data.moment
import java.io.File
import java.io.IOException
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val format = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")

@Composable
fun FilesPage(model: AppModel, files: Files) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var list by remember(files) { mutableStateOf(files.list()) }
    var deleting by remember { mutableStateOf<File?>(null) }
    var exporting by remember { mutableStateOf<File?>(null) }
    val export = rememberLauncherForActivityResult(CreateDocument("*/*")) { target ->
        val file = exporting ?: return@rememberLauncherForActivityResult
        exporting = null
        if (target != null) scope.launch {
            model.tell(try {
                withContext(Dispatchers.IO) { (context.contentResolver.openOutputStream(target) ?: throw IOException()).use { out -> file.inputStream().use { it.copyTo(out) } } }
                "已另存到手机。"
            } catch (_: IOException) {
                "没有保存成功，请换一个位置再试。"
            })
        }
    }
    fun attempt(work: () -> Unit) = try { work() } catch (error: Advice) { model.tell(error.message.orEmpty()) }

    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text("文件", style = MaterialTheme.typography.headlineSmall)
            Hint("业务页面导出的表格和下载的客户附件都在这里，只有当前账号能看到。来自客户的附件请核实后再打开。", Modifier.padding(top = 4.dp))
        }
        if (list.isEmpty()) item { Panel { Text("还没有文件"); Hint("在「业务」里导出表格或下载附件后，会自动出现在这里。") } }
        items(list, key = { it.name }) { file ->
            Panel(Modifier.clickable { attempt { files.open(file) } }, PaddingValues(16.dp, 10.dp, 4.dp, 10.dp)) {
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                    Glyph(R.drawable.ic_files, tint = Ink.link)
                    Column(Modifier.weight(1f)) {
                        Text(file.name, maxLines = 2, overflow = TextOverflow.MiddleEllipsis)
                        Hint(moment(file.lastModified() / 1000).format(format) + " · " + Formatter.formatShortFileSize(context, file.length()))
                    }
                    Box {
                        var open by remember { mutableStateOf(false) }
                        IconButton({ open = true }) { Glyph(R.drawable.ic_more, "${file.name} 的操作") }
                        DropdownMenu(open, { open = false }) {
                            DropdownMenuItem({ Text("分享") }, { open = false; attempt { files.share(file) } })
                            DropdownMenuItem({ Text("另存到手机") }, { open = false; exporting = file; export.launch(file.name) })
                            DropdownMenuItem({ Text("删除", color = Ink.bad) }, { open = false; deleting = file })
                        }
                    }
                }
            }
        }
    }
    deleting?.let { file ->
        AlertDialog({ deleting = null }, { TextButton({ file.delete(); deleting = null; list = files.list() }) { Text("删除", color = Ink.bad) } },
            dismissButton = { TextButton({ deleting = null }) { Text("取消") } }, title = { Text("删除这个文件？") }, text = { Text("${file.name} 会从本机删除，无法恢复。业务系统里的记录不受影响。") })
    }
}
