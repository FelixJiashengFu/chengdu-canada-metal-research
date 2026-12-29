package com.cdlishengmetal.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cdlishengmetal.app.R

/** The files come from orders/app/legal, which also feeds the public pages the app stores link to. */
enum class Document(val title: String, val file: String) { 
    PRIVACY("隐私政策", "privacy.md"), TERMS("用户协议", "terms.md"),
    COLLECTED("已收集个人信息清单", "collected.md"), SHARED("第三方共享清单", "shared.md"),
 }

@Composable
fun DocumentPage(document: Document, close: () -> Unit) {
    val assets = LocalContext.current.assets
    val lines = remember(document) { assets.open(document.file).reader().use { it.readLines() }.filter { it.isNotBlank() } }
    BackHandler(onBack = close)
    Column(Modifier.fillMaxSize().safeDrawingPadding()) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(close) { Glyph(R.drawable.ic_back, "返回") }
            Text(document.title, style = MaterialTheme.typography.titleMedium)
        }
        LazyColumn(contentPadding = PaddingValues(20.dp, 8.dp, 20.dp, 32.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(lines) { line ->
                when {
                    line.startsWith("## ") -> Text(line.drop(3), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    line.startsWith("# ") -> Text(line.drop(2), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    line.startsWith("- ") -> Text("·  " + line.drop(2))
                    else -> Text(line)
                }
            }
        }
    }
}
